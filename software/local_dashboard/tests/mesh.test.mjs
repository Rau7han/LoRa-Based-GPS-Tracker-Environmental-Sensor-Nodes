import test from 'node:test';import assert from 'node:assert/strict';
import {Store} from '../bridge/store.mjs';import {normalize} from '../bridge/telemetry.mjs';
const packet=(boot,q,up,hop=0)=>({id:1,type:'env',q,up,ok:true,c:25,rh:60,hpa:1000,_mesh:{boot,message:q,hop,via:hop?2:0,rssi:-88,snr:7}});
test('Mesh metadata identifies origin path and final-hop signal',()=>{const a=normalize(packet(123,1,10,1)).attributes;assert.equal(a.meshRoute,'relayed');assert.equal(a.meshVia,2);assert.equal(a.meshBoot,123);assert.equal(a.rssi,-88);});
test('Same packet through direct and relay is stored once; quick reboot is distinct; delayed old boot ignored',()=>{const store=new Store(':memory:',{nodes:[{radioId:1,uniqueId:'NODE_001'}]});try{assert(store.ingest('NODE_001',packet(123,1,10),10000));assert(!store.ingest('NODE_001',packet(123,1,10,1),11000));assert(store.ingest('NODE_001',packet(456,1,10,1),12000));assert(!store.ingest('NODE_001',packet(123,2,11),13000));assert.equal(store.stats().stored,2);assert.equal(store.latest()[0].radio.meshVia,2);}finally{store.close();}});
test('Snapshot preserves each sensor page route, not only newest packet route',()=>{const store=new Store(':memory:',{nodes:[{radioId:1,uniqueId:'NODE_001'}]});try{store.snapshot({nodes:[{rssi:-50,snr:12,env:{age:2,data:packet(123,1,10,1)},gps:{age:0,data:{...packet(123,2,12),type:'gps',fix:false,sat:0}}}]},20000);assert.equal(store.latest()[0].groups.env.attributes.meshVia,2);assert.equal(store.latest()[0].groups.gps.attributes.meshRoute,'direct');assert.equal(store.latest()[0].lastFix,null);}finally{store.close();}});
test('Legacy snapshot radio metrics follow the newest reception across a reboot', () => {
  const store = new Store(':memory:', { nodes: [{ radioId: 1, uniqueId: 'NODE_001' }] });
  try {
    const node = {
      rssi: -60,
      snr: 9,
      env: { age: 12, data: { id: 1, type: 'env', q: 100, up: 150, ok: true } },
      gps: { age: 0, data: { id: 1, type: 'gps', q: 1, up: 1, fix: false } },
    };
    assert.equal(store.snapshot({ nodes: [node] }, 20000), 2);
    const latest = store.latest()[0];
    assert.equal(latest.groups.env.attributes.rssi, undefined);
    assert.equal(latest.groups.gps.attributes.rssi, -60);
    assert.equal(latest.radio.snr, 9);
    assert.equal(latest.radio.received, 20000);
  } finally {
    store.close();
  }
});
