import fs from 'node:fs';
import path from 'node:path';
// Byte ranges let PMTiles read only the requested local tiles, never the whole archive.
export function serveMap(req,res,url,root){
 if(!url.pathname.startsWith('/offline-maps/'))return false;
 const relative=decodeURIComponent(url.pathname.slice('/offline-maps/'.length));
 const file=path.resolve(root,relative);
 if(!file.startsWith(path.resolve(root)+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
  res.writeHead(404);res.end();return true;
 }
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return true;}
 const size=fs.statSync(file).size;
 const headers={'Accept-Ranges':'bytes','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Type':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':'application/octet-stream'};
 let start=0,end=size-1,status=200;
 if(req.method==='GET'&&req.headers.range){
  const m=/^bytes=(\d*)-(\d*)$/i.exec(req.headers.range);
  if(!m||(!m[1]&&!m[2])){res.writeHead(416,{'Content-Range':`bytes */${size}`});res.end();return true;}
  if(!m[1])start=Math.max(0,size-Number(m[2]));else{start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size){res.writeHead(416,{'Content-Range':`bytes */${size}`});res.end();return true;}
  status=206;headers['Content-Range']=`bytes ${start}-${end}/${size}`;
 }
 headers['Content-Length']=Math.max(0,end-start+1);res.writeHead(status,headers);
 if(req.method==='HEAD'||!size)res.end();else fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
 return true;
}
