// Local loopback preview using the same handler as Vercel.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import handler from './api/investigate.js';
import sourceHandler from './api/sources.js';
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',png:'image/png',svg:'image/svg+xml',txt:'text/plain',wasm:'application/wasm'};
createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/api/investigate'||path==='/api/sources'){
   let body='';
   for await(const part of req){body+=part;if(body.length>2048){res.writeHead(413).end();return}}
   req.body=JSON.parse(body||'{}');
   res.status=n=>{res.statusCode=n;return res};
   res.json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value))};
   return await (path==='/api/sources'?sourceHandler:handler)(req,res);
  }
  const name=path==='/'?'index.html':path.slice(1);
  if(!/^[\w-]+\.(html|js|css|json)$/.test(name)&&!/^vendor\/phase2\/[\w.-]+\.(js|css|json|png|svg|txt|wasm)$/.test(name)&&name!=='lib/phase2-tools.js')return res.writeHead(404).end();
  const content=await readFile(new URL(name,import.meta.url));
  res.writeHead(200,{'Content-Type':types[name.split('.').pop()]+'; charset=utf-8'}).end(content);
 }catch{res.writeHead(400).end()}
}).listen(Number(process.env.PORT||3038),'127.0.0.1');
