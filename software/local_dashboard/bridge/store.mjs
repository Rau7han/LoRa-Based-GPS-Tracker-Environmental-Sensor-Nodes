import { DatabaseSync } from 'node:sqlite';
import { normalize, osmandParams, groups } from './telemetry.mjs';

const packetOnlyAttributes = new Set(['sequence', 'nodeUptime', 'packetType', 'gpsValid', 'rssi', 'snr']);

export class Store {
 constructor(file, config) {
  this.config=config;this.db=new DatabaseSync(file);this.db.exec(`PRAGMA journal_mode=WAL;PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS nodes (uid TEXT PRIMARY KEY, boot INTEGER NOT NULL, uptime REAL, seq INTEGER, received INTEGER, gaps INTEGER DEFAULT 0, packets INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS packets (id INTEGER PRIMARY KEY,uid TEXT,boot INTEGER,seq INTEGER,type TEXT,received INTEGER,record TEXT,raw TEXT,forwarded INTEGER DEFAULT 0,attempts INTEGER DEFAULT 0,next_try INTEGER DEFAULT 0,error TEXT,UNIQUE(uid,boot,seq,type));
  CREATE INDEX IF NOT EXISTS packet_history ON packets(uid,received);CREATE INDEX IF NOT EXISTS outbox ON packets(forwarded,next_try);
  CREATE INDEX IF NOT EXISTS packet_fix ON packets(uid,received DESC,id DESC) WHERE type='gps' AND json_extract(record,'$.position') IS NOT NULL;
  CREATE INDEX IF NOT EXISTS packet_radio ON packets(uid,received DESC,id DESC) WHERE json_extract(record,'$.attributes.rssi') IS NOT NULL;`);
  this._inserts=0;
 }
 ingest(uid,payload,received,metrics={}) {
  const record=normalize(payload,metrics);if(!record)return false;
  let n=this.db.prepare('SELECT * FROM nodes WHERE uid=?').get(uid);
  if(n && received<n.received && record.uptime>n.uptime+3 && record.sequence>n.seq)return false;
  const explicitBoot=record.attributes.meshBoot;
  let boot=explicitBoot ? -explicitBoot : n?.boot||received;
  if(explicitBoot && n && boot!==n.boot && this.db.prepare('SELECT 1 FROM packets WHERE uid=? AND boot=? LIMIT 1').get(uid,boot))return false;
  // A restart requires a lower sequence AND lower uptime. Cached pages are ordered before ingestion.
  if(!explicitBoot&&n&&record.uptime+3<n.uptime&&record.sequence<n.seq&&received>n.received)boot=received;
  const result=this.db.prepare('INSERT OR IGNORE INTO packets(uid,boot,seq,type,received,record,raw) VALUES(?,?,?,?,?,?,?)').run(uid,boot,record.sequence,record.type,received,JSON.stringify(record),JSON.stringify(payload));
  if(!result.changes)return false;
  const advance=!n||boot!==n.boot||(record.sequence>n.seq&&received>=n.received-2000);
  const gap=n&&boot===n.boot&&record.sequence>n.seq ? Math.max(0,record.sequence-n.seq-1):0;
  if(advance)this.db.prepare(`INSERT INTO nodes(uid,boot,uptime,seq,received,gaps,packets) VALUES(?,?,?,?,?,?,1)
  ON CONFLICT(uid) DO UPDATE SET boot=excluded.boot,uptime=excluded.uptime,seq=excluded.seq,received=excluded.received,gaps=nodes.gaps+excluded.gaps,packets=nodes.packets+1`).run(uid,boot,record.uptime,record.sequence,Math.max(received,n?.received||0),gap);
  else this.db.prepare('UPDATE nodes SET packets=packets+1 WHERE uid=?').run(uid);
  if(++this._inserts%200===0)this.db.exec('PRAGMA wal_checkpoint(PASSIVE)');
  return true;
 }
 snapshot(state,now=Date.now()) {
  let added=0;
  for(const node of state.nodes||[]) {
   const pages=groups.map(type=>node[type]).filter(p=>p?.data&&Number.isFinite(p.age)&&p.age>=0&&p.age<86400).sort((a,b)=>b.age-a.age||a.data.q-b.data.q);
   // Packet counters can reset on reboot, so prefer reception age.
   const newest=pages.at(-1);
   for(const page of pages) {
    const mapping=this.config.nodes.find(n=>n.radioId===page.data.id);if(!mapping)continue;
    const metrics=page===newest?{rssi:node.rssi,snr:node.snr}:{};
    if(this.ingest(mapping.uniqueId,page.data,now-Math.round(page.age*1000),metrics))added++;
   }
  }
  return added;
 }
 latest() {
  return this.config.nodes.map(mapping=>{
   const n=this.db.prepare('SELECT * FROM nodes WHERE uid=?').get(mapping.uniqueId);
   const result={...mapping,lastReceived:n?.received??null,packets:n?.packets||0,sequenceGaps:n?.gaps||0,groups:{},lastFix:null};
   for(const type of groups) {
    const p=this.db.prepare('SELECT received,record FROM packets WHERE uid=? AND type=? ORDER BY received DESC,id DESC LIMIT 1').get(mapping.uniqueId,type);
    if(p)result.groups[type]={received:p.received,...JSON.parse(p.record)};
   }
   const fixes=this.db.prepare("SELECT received,record FROM packets WHERE uid=? AND type='gps' AND json_extract(record,'$.position') IS NOT NULL ORDER BY received DESC,id DESC LIMIT 1").all(mapping.uniqueId);
   for(const p of fixes){const r=JSON.parse(p.record);if(r.position){result.lastFix={received:p.received,...r.position};break;}}
   const radio=this.db.prepare("SELECT received,record FROM packets WHERE uid=? AND json_extract(record,'$.attributes.rssi') IS NOT NULL ORDER BY received DESC,id DESC LIMIT 1").get(mapping.uniqueId);
   if(radio)result.radio={received:radio.received,...JSON.parse(radio.record).attributes};
   return result;
  });
 }
 history(uid,from,to,limit=20000) {
  return this.db.prepare('SELECT id,received,record FROM packets WHERE uid=? AND received BETWEEN ? AND ? ORDER BY received,id LIMIT ?').all(uid,from,to,limit).map(p=>({id:p.id,time:p.received,...JSON.parse(p.record)}));
 }
 pending() {return this.db.prepare('SELECT * FROM packets WHERE forwarded=0 AND next_try<=? ORDER BY id LIMIT 25').all(Date.now());}
 stats(){return {stored:this.db.prepare('SELECT count(*) AS n FROM packets').get().n,pending:this.db.prepare('SELECT count(*) AS n FROM packets WHERE forwarded=0').get().n};}
 async flush(ingestion) {
  for(const row of this.pending()) {
   try {
    const record=JSON.parse(row.record);
    // Traccar's no-fix fallback starts at (0,0) / 1980 and can corrupt first-trip distance.
    // Keep all sensor/no-fix messages in the journal; forward only actual GPS fixes.
    if(!record.position){this.db.prepare('UPDATE packets SET forwarded=2,error=NULL WHERE id=?').run(row.id);continue;}
    const attributes={};
    for(const type of ['env','imu','health']) {
      const p=this.db.prepare('SELECT record FROM packets WHERE uid=? AND boot=? AND type=? AND received<=? AND received>=? ORDER BY received DESC,id DESC LIMIT 1').get(row.uid,row.boot,type,row.received,row.received-45000);
      if(!p)continue;
      for(const [key,value] of Object.entries(JSON.parse(p.record).attributes)) {
       if(!packetOnlyAttributes.has(key)&&!key.startsWith('mesh'))attributes[key]=value;
      }
    }
    record.attributes={...attributes,...record.attributes};
    const body=osmandParams(row.uid,record,row.received);
    const response=await fetch(ingestion,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body,signal:AbortSignal.timeout(3000)});
    if(!response.ok)throw Error(`OsmAnd HTTP ${response.status}`);
    await response.text();this.db.prepare('UPDATE packets SET forwarded=1,error=NULL WHERE id=?').run(row.id);
   } catch(e){this.db.prepare('UPDATE packets SET attempts=attempts+1,next_try=?,error=? WHERE id=?').run(Date.now()+Math.min(60000,1000*2**Math.min(row.attempts,6)),e.message,row.id);break;}
  }
 }
 close(){this.db.close();}
}
