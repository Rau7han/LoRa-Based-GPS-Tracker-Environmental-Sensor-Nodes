import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {Store} from '../bridge/store.mjs';import {serveMap} from '../bridge/maps.mjs';
async function listen(server){await new Promise(r=>server.listen(0,'127.0.0.1',r));return `http://127.0.0.1:${server.address().port}`;}
async function close(server){server.closeAllConnections();await new Promise(r=>server.close(r));}
test('No-fix telemetry stays local; valid fixes include fresh sensors and retry durably',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'fieldlink-forward-'));let requests=[],fail=true;
 const server=http.createServer(async(req,res)=>{let b='';for await(const c of req)b+=c;requests.push(new URLSearchParams(b));res.writeHead(fail?503:200);res.end();});const url=await listen(server);
 const s=new Store(path.join(dir,'db'),{nodes:[{radioId:1,uniqueId:'NODE_001'}]});const now=Date.now();
 try{
  s.ingest('NODE_001',{id:1,q:1,up:1,type:'env',ok:true,c:25,rh:50,hpa:1000},now-20000);
  s.ingest('NODE_001',{id:1,q:2,up:2,type:'gps',fix:false,sat:0},now-15000);
  await s.flush(url);assert.equal(requests.length,0);assert.equal(s.stats().stored,2);assert.equal(s.stats().pending,0);
  s.ingest('NODE_001',{id:1,q:3,up:3,type:'gps',fix:true,lat:12.9,lon:77.5,kmh:18.52},now);
  await s.flush(url);assert.equal(s.stats().pending,1);assert.equal(requests[0].get('temperature'),'25');assert.equal(requests[0].get('speed'),'10');assert.equal(requests[0].get('lat'),'12.9');
  fail=false;s.db.exec('UPDATE packets SET next_try=0');await s.flush(url);assert.equal(s.stats().pending,0);assert.equal(requests.length,2);
  s.ingest('NODE_001',{id:1,q:4,up:60,type:'gps',fix:true,lat:12.91,lon:77.51},now+60000);await s.flush(url);assert.equal(requests[2].has('temperature'),false);
 }finally{s.close();await close(server);rmSync(dir,{recursive:true});}
});
test('Forwarded GPS fixes inherit sensor values without inheriting mesh routing', async () => {
 const requests = [];
 const server = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  requests.push(new URLSearchParams(body));
  res.writeHead(200).end();
 });
 const url = await listen(server);
 const store = new Store(':memory:', { nodes: [{ radioId: 1, uniqueId: 'NODE_001' }] });
 const now = Date.now();
 try {
  const fix = { id: 1, type: 'gps', fix: true, lat: 12.9, lon: 77.5 };
  const mesh = { boot: 123, message: 1, hop: 1, via: 2, rssi: -88, snr: 7 };
  assert(store.ingest('NODE_001', { id: 1, q: 1, up: 20, type: 'env', c: 25, ok: true, _mesh: mesh }, now - 2000));
  assert(store.ingest('NODE_001', { ...fix, q: 2, up: 21 }, now - 1000));
  assert(store.ingest('NODE_001', { ...fix, q: 3, up: 22, _mesh: { ...mesh, message: 3, hop: 0, via: 0, rssi: -72 } }, now));
  await store.flush(url);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].get('temperature'), '25');
  assert.equal(requests[0].has('rssi'), false);
  assert.equal([...requests[0].keys()].some(key => key.startsWith('mesh')), false);
  assert.equal(requests[1].get('temperature'), '25');
  assert.equal(requests[1].get('meshRoute'), 'direct');
  assert.equal(requests[1].get('meshMessage'), '3');
  assert.equal(requests[1].get('rssi'), '-72');
 } finally {
  store.close();
  await close(server);
 }
});
test('Offline PMTiles range serving, HEAD and invalid ranges',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'fieldlink-maps-'));writeFileSync(path.join(dir,'test.pmtiles'),'PMTiles0123456789');
 const server=http.createServer((req,res)=>{if(!serveMap(req,res,new URL(req.url,'http://localhost'),dir)){res.writeHead(404);res.end();}});const url=await listen(server);
 try{
  let r=await fetch(url+'/offline-maps/test.pmtiles',{headers:{Range:'bytes=0-6'}});assert.equal(r.status,206);assert.equal(await r.text(),'PMTiles');assert.equal(r.headers.get('content-range'),'bytes 0-6/17');
  r=await fetch(url+'/offline-maps/test.pmtiles',{method:'HEAD'});assert.equal(r.headers.get('content-length'),'17');assert.equal(await r.text(),'');
  const rangedHead = await fetch(url+'/offline-maps/test.pmtiles', {
   method: 'HEAD',
   headers: { Range: 'bytes=0-6' },
  });
  assert.equal(rangedHead.status, 200);
  assert.equal(rangedHead.headers.get('content-length'), '17');
  assert.equal(rangedHead.headers.has('content-range'), false);
  assert.equal(await rangedHead.text(), '');
  const suffix = await fetch(url+'/offline-maps/test.pmtiles', { headers: { Range: 'Bytes=-3' } });
  assert.equal(suffix.status, 206);
  assert.equal(suffix.headers.get('content-range'), 'bytes 14-16/17');
  assert.equal(await suffix.text(), '789');
  r=await fetch(url+'/offline-maps/test.pmtiles',{headers:{Range:'bytes=50-60'}});assert.equal(r.status,416);
  r=await fetch(url+'/offline-maps/missing.pmtiles');assert.equal(r.status,404);
 }finally{await close(server);rmSync(dir,{recursive:true});}
});
