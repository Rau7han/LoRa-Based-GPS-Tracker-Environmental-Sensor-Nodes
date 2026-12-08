import http from 'node:http';
import net from 'node:net';
import { serveMap } from './maps.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.mjs';
import { privateGateway } from './telemetry.mjs';
import {connectionOptions,connectionUpdate,readGateway} from './gateway.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const configPath=path.join(ROOT,'config/local.json');
const config={...JSON.parse(fs.readFileSync(path.join(ROOT,'config/example.json'))),...(fs.existsSync(configPath)?JSON.parse(fs.readFileSync(configPath)): {})};
config.gatewayUrl=privateGateway(config.gatewayUrl);
const runtime=process.env.FIELDLINK_DATA||path.join(ROOT,'runtime');fs.mkdirSync(runtime,{recursive:true});
const store=new Store(path.join(runtime,'telemetry.sqlite'),config);
const backend=new URL(config.backend);
const streams=new Map();
const clientSockets=new Set();
let gateway={connected:false,radio:false,lastPoll:null,lastSuccess:null,error:'Waiting for gateway',packets:0,errors:0};
let polling=false,flushing=false;
const json=(res,code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
async function auth(req){
 const headers={cookie:req.headers.cookie||''};
 const response=await fetch(`${config.backend}/api/session`,{headers,signal:AbortSignal.timeout(3000)});
 if(!response.ok)return null;
 const user=await response.json();
 const devices=await fetch(`${config.backend}/api/devices`,{headers,signal:AbortSignal.timeout(3000)});
 if(!devices.ok)return null;
 return {user,allowed:new Set((await devices.json()).map(d=>d.uniqueId))};
}
function state(allowed,snapshot){const base=snapshot||{...store.stats(),nodes:store.latest()};return {gateway:{...gateway,url:config.gatewayUrl,connection:connectionOptions(config)},stored:base.stored,pending:base.pending,staleSeconds:config.staleSeconds,nodes:base.nodes.filter(n=>allowed.has(n.uniqueId)),serverTime:Date.now()};}
function publish(){if(!streams.size)return;const snapshot={stored:store.stats().stored,pending:store.stats().pending,nodes:store.latest()};for(const [res,{allowed}] of streams){if(!res.destroyed)res.write(`event: state\ndata: ${JSON.stringify(state(allowed,snapshot))}\n\n`);}}
let pollPending=false;
async function poll(){
 if(polling){pollPending=true;return;}
 polling=true;const address=config.gatewayUrl;
 try{
  const data=await readGateway(address,1800);if(address!==config.gatewayUrl)return;
  store.snapshot(data);gateway={...gateway,connected:true,transport:data.transport||'wifi',radio:data.radio===true,radioError:data.radioError??null,radioRecoveries:data.radioRecoveries??0,lastPoll:Date.now(),lastSuccess:Date.now(),error:null,packets:data.packets??0,errors:data.errors??0,meshVersion:data.meshVersion??null,meshDuplicates:data.meshDuplicates??0,meshTestDropDirect:data.meshTestDropDirect??0};
 }catch(e){if(address!==config.gatewayUrl)return;gateway={...gateway,connected:false,lastPoll:Date.now(),error:e.name==='TimeoutError'?'Gateway unreachable':e.message};}
 finally{polling=false;publish();if(pollPending){pollPending=false;poll();}}
}
async function flush(){if(flushing)return;flushing=true;try{await store.flush(config.ingestion);}catch(e){console.error('Queue:',e.message);}finally{flushing=false;}}
function sameOrigin(req){const o=req.headers.origin;return !o||o===`http://${req.headers.host}`;}
async function readBody(req){let data='';for await(const c of req){data+=c;if(data.length>16384)throw Error('Request too large');}return JSON.parse(data||'{}');}
function proxy(req,res){
 const upstream=http.request({hostname:backend.hostname,port:backend.port||80,path:req.url,method:req.method,headers:{...req.headers,host:backend.host}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});
 upstream.setTimeout(30000,()=>upstream.destroy(Error('Backend timeout')));
 upstream.on('error',()=>{if(!res.headersSent)json(res,502,{error:'Traccar is starting or unavailable'});else res.destroy();});req.pipe(upstream);
}
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(serveMap(req,res,url,path.join(runtime,'maps')))return;
  if(url.pathname==='/health'){json(res,200,{service:'fieldlink',version:'1.0.0',backend:config.backend,gatewayConnected:gateway.connected});return;}
  if(url.pathname.startsWith('/local-api/')){
   if(!sameOrigin(req)){json(res,403,{error:'Cross-origin request rejected'});return;}
   const session=await auth(req);if(!session){json(res,401,{error:'Sign in to Traccar'});return;}
   if(url.pathname==='/local-api/state'){json(res,200,state(session.allowed));return;}
   if(url.pathname==='/local-api/events'){
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive','X-Accel-Buffering':'no'});
    streams.set(res,session);res.write(`event: state\ndata: ${JSON.stringify(state(session.allowed))}\n\n`);
    const expire=setTimeout(()=>res.end(),60000);req.on('close',()=>{clearTimeout(expire);streams.delete(res);});return;
   }
   if(url.pathname==='/local-api/history'){
    const uid=url.searchParams.get('node');if(!session.allowed.has(uid)){json(res,403,{error:'Device access denied'});return;}
    const from=Number(url.searchParams.get('from')),to=Number(url.searchParams.get('to'));
    if(!Number.isFinite(from)||!Number.isFinite(to)||from>to||to-from>31*86400000){json(res,400,{error:'Select a valid range of up to 31 days'});return;}
    const rows=store.history(uid,from,to,20001);json(res,200,{rows:rows.slice(0,20000),truncated:rows.length>20000,from,to});return;
   }
   if(url.pathname==='/local-api/gateway/test'&&req.method==='POST'){
    if(!session.user.administrator){json(res,403,{error:'Administrator required'});return;}
    const candidate=connectionUpdate(config,await readBody(req));
    try{const sample=await readGateway(candidate.gatewayUrl);json(res,200,{reachable:true,radio:sample.radio,packets:sample.packets??0,onlineNodes:sample.nodes.filter(n=>n.online).length,url:candidate.gatewayUrl});}
    catch(e){json(res,200,{reachable:false,error:e.name==='TimeoutError'?'Gateway timed out. Check its power, IP address and the laptop Wi-Fi network.':e.message});}return;
   }
   if(url.pathname==='/local-api/config'&&req.method==='POST'){
    if(!session.user.administrator){json(res,403,{error:'Administrator required'});return;}
    const next=connectionUpdate(config,await readBody(req));
    const temporary=configPath+'.tmp';fs.writeFileSync(temporary,JSON.stringify(next,null,2),{mode:0o600});fs.renameSync(temporary,configPath);Object.assign(config,next);
    gateway={...gateway,connected:false,radio:false,transport:connectionOptions(config).mode,lastSuccess:null,error:'Connecting to selected gateway',packets:0,errors:0};publish();poll();json(res,200,{gatewayUrl:config.gatewayUrl,connection:connectionOptions(config)});return;
   }
   json(res,404,{error:'Not found'});return;
  }
  if(url.pathname==='/api'||url.pathname.startsWith('/api/')){proxy(req,res);return;}
  // Serve the customized upstream build, keeping the original backend API intact.
  const build=path.join(ROOT,'frontend/build');
  if(!fs.existsSync(path.join(build,'index.html'))){proxy(req,res);return;}
  let requested=path.resolve(build,'.'+decodeURIComponent(url.pathname));
  if(!requested.startsWith(build+path.sep)&&requested!==build){json(res,403,{error:'Invalid path'});return;}
  if(!fs.existsSync(requested)||!fs.statSync(requested).isFile()){if(path.extname(url.pathname)){json(res,404,{error:'Asset not found'});return;}requested=path.join(build,'index.html');}
  const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.geojson':'application/geo+json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.woff2':'font/woff2','.ttf':'font/ttf','.mp3':'audio/mpeg'};
  res.writeHead(200,{'Content-Type':types[path.extname(requested)]||'application/octet-stream','Cache-Control':requested.endsWith('index.html')?'no-store':'public,max-age=3600','X-Content-Type-Options':'nosniff'});fs.createReadStream(requested).pipe(res);
 }catch(e){if(!res.headersSent)json(res,400,{error:e.message});else res.end();}
});
server.on('connection',socket=>{clientSockets.add(socket);socket.on('close',()=>clientSockets.delete(socket));});
server.on('upgrade',(req,socket,head)=>{
 if(!req.url.startsWith('/api/socket')){socket.destroy();return;}
 const target=net.connect(Number(backend.port)||80,backend.hostname,()=>{
  let headers=`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`;
  for(let i=0;i<req.rawHeaders.length;i+=2)headers+=`${req.rawHeaders[i]}: ${req.rawHeaders[i+1]}\r\n`;
  target.write(headers+'\r\n');if(head.length)target.write(head);socket.pipe(target).pipe(socket);
 });target.on('error',()=>socket.destroy());socket.on('error',()=>target.destroy());socket.on('close',()=>target.destroy());
});
server.listen(config.port,'127.0.0.1',()=>console.log(`FIELDLINK http://localhost:${config.port}`));
const pollTimer=setInterval(poll,config.pollMs),flushTimer=setInterval(flush,1000),heart=setInterval(publish,5000);poll();
function close(){clearInterval(pollTimer);clearInterval(flushTimer);clearInterval(heart);for(const res of streams.keys())res.end();server.close(()=>{store.close();process.exit(0);});for(const socket of clientSockets)socket.destroy();}
process.on('SIGINT',close);process.on('SIGTERM',close);
