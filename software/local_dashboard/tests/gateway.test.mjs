import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';
import {connectionOptions,connectionUpdate,readGateway,USB_URL} from '../bridge/gateway.mjs';
test('Switching transports remembers Wi-Fi address without modifying input settings',()=>{
 const config={gatewayUrl:USB_URL,usbGatewayEnabled:true};
 const wifi=connectionUpdate(config,{mode:'wifi',wifiUrl:'http://192.168.1.26'});
 assert.equal(config.gatewayUrl,USB_URL);assert.equal(wifi.gatewayMode,'wifi');
 const usb=connectionUpdate(wifi,{mode:'usb'});assert.equal(usb.gatewayUrl,USB_URL);assert.equal(connectionOptions(usb).wifiUrl,'http://192.168.1.26');
 assert.throws(()=>connectionUpdate(config,{mode:'wifi',wifiUrl:'http://example.com'}));
 assert.throws(()=>connectionUpdate(config,{mode:'wifi',wifiUrl:USB_URL}));
 assert.throws(()=>connectionUpdate(config,{mode:'automatic'}));
 assert.throws(()=>connectionUpdate({usbGatewayEnabled:false},{mode:'usb'}));
});
test('Connection probe accepts gateway snapshots, rejects unrelated JSON and redirects',async()=>{
 let response='good';const server=http.createServer((req,res)=>{
  if(response==='redirect'){res.writeHead(302,{Location:'http://example.com'});res.end();return;}
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify(response==='good'?{radio:true,nodes:[],packets:0}:{nodes:[]}));
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}`;
 try{assert.equal((await readGateway(url)).radio,true);response='bad';await assert.rejects(readGateway(url),/supported gateway/);response='redirect';await assert.rejects(readGateway(url));}
 finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
