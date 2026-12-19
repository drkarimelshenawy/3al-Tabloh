'use strict';
// Local synthetic QA wrapper. Cloudflare runs worker.mjs with no Node APIs.
const http=require('node:http');
const {Readable}=require('node:stream');
const {createFetchHandler,routeInput,normalize,ATTRIBUTION}=require('./adapter.mjs');
function createGateway(options){
 const handle=createFetchHandler(options);
 return http.createServer({requestTimeout:6000,headersTimeout:4000,maxHeaderSize:8192},async(req,res)=>{
  const abort=new AbortController();
  res.once('close',()=>abort.abort());
  try {
   const request=new Request('https://localhost'+req.url,{
    method:req.method,headers:req.headers,signal:abort.signal,
    ...(req.method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})
   });
   const result=await handle(request);
   if(res.destroyed)return;
   res.writeHead(result.status,Object.fromEntries(result.headers));
   res.end(result.body?Buffer.from(await result.arrayBuffer()):undefined);
  }catch{
   if(res.destroyed||res.writableEnded)return;
   res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});
   res.end('{"error":"provider-unavailable"}');
  }
 });
}
module.exports={createGateway,routeInput,normalize,ATTRIBUTION};
