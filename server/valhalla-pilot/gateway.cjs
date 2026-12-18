'use strict';
const http=require('node:http');

function routeInput(data){
 if(!data||!Array.isArray(data.locations)||data.locations.length<2||data.locations.length>6)return null;
 if(!['auto','motorcycle'].includes(data.costing))return null;
 if(data.alternates!==undefined&&![0,1,2].includes(data.alternates))return null;
 const locations=[];
 for(const point of data.locations){
  const {lat,lon}=point||{};
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<21.5||lat>32.5||lon<24||lon>37)return null;
  locations.push({lat,lon});
 }
 if(locations.every(v=>v.lat===locations[0].lat&&v.lon===locations[0].lon))return null;
 return {locations,costing:data.costing,alternates:locations.length===2?(data.alternates||0):0,
  format:'osrm',shape_format:'geojson',language:'en-US',units:'kilometers'};
}

function createGateway({engine='http://127.0.0.1:8002',origin='https://localhost',timeoutMs=4200,
 maxConcurrent=2,maxPerMinute=40,now=Date.now,fetcher=fetch}={}){
 const upstream=new URL(engine);
 if(upstream.origin!==engine||upstream.hostname!=='127.0.0.1'||upstream.protocol!=='http:'||upstream.username||upstream.password)
  throw Error('Pilot engine must be loopback HTTP');
 const approved=new URL(origin);
 if(approved.origin!==origin||approved.protocol!=='https:'||approved.username||approved.password)
  throw Error('Expected an exact HTTPS app origin');
 let active=0,count=0,windowStart=now();
 const server=http.createServer({requestTimeout:6000,headersTimeout:4000,maxHeaderSize:8192},async(req,res)=>{
  const reply=(status,body)=>{
   if(res.destroyed||res.writableEnded)return;
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
   res.end(body===null?'':typeof body==='string'?body:JSON.stringify(body));
  };
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Vary','Origin');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.headers.origin&&req.headers.origin!==origin)return reply(403,{error:'origin'});
  if(req.headers.origin===origin)res.setHeader('Access-Control-Allow-Origin',origin);
  if(req.url==='/route'&&req.method==='OPTIONS'){
   res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
   res.setHeader('Access-Control-Allow-Headers','Content-Type');
   res.setHeader('Access-Control-Max-Age','600');
   return reply(204,null);
  }
  const health=req.url==='/healthz'&&req.method==='GET';
  if(req.url!=='/route'&&!health)return reply(404,{error:'not-found'});
  if(!health&&req.method!=='POST'){res.setHeader('Allow','POST, OPTIONS');return reply(405,{error:'method'});}
  if(!health&&!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return reply(415,{error:'type'});
  if(!health&&(req.headers['content-encoding']||Number(req.headers['content-length']||0)>4096))
   return reply(413,{error:'size'});
  const elapsed=now()-windowStart;
  if(elapsed>=60000){count=0;windowStart=now();}
  if(active>=maxConcurrent||(!health&&count>=maxPerMinute)){
   res.setHeader('Retry-After',String(active>=maxConcurrent?2:Math.max(1,Math.ceil((60000-elapsed)/1000))));
   return reply(429,{error:'busy'});
  }
  if(!health)count++;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),health?Math.min(1400,timeoutMs):timeoutMs);
  active++;
  res.once('close',()=>controller.abort());
  try{
   let request;
   if(!health){
    const parts=[];let length=0;
    for await(const part of req){
     if((length+=part.length)>4096)return reply(413,{error:'size'});
     parts.push(part);
    }
    try{request=routeInput(JSON.parse(Buffer.concat(parts).toString('utf8')));}catch{}
    if(!request)return reply(400,{error:'route-parameters'});
   }
   const remote=await fetcher(new URL(health?'/status':'/route',upstream),{
    method:health?'GET':'POST',redirect:'error',signal:controller.signal,
    ...(health?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(request)})
   });
   if(!remote.ok)return reply(health?503:remote.status===400?422:503,{error:health?'not-ready':remote.status===400?'no-route':'engine'});
   if(health)return reply(200,{status:'ready'});
   if(!remote.body)return reply(503,{error:'engine'});
   const reader=remote.body.getReader(),parts=[];let size=0;
   for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    if((size+=value.byteLength)>8*1024*1024){await reader.cancel();return reply(503,{error:'engine'});}
    parts.push(Buffer.from(value));
   }
   const raw=Buffer.concat(parts).toString('utf8'),route=JSON.parse(raw);
   if(route.code!=='Ok'||!Array.isArray(route.routes)||!route.routes.some(r=>r?.geometry?.type==='LineString'&&r.geometry.coordinates?.length>1&&r.legs?.some(l=>l.steps?.length)))
    return reply(422,{error:'no-route'});
   reply(200,raw);
  }catch{
   reply(controller.signal.aborted?504:503,{error:controller.signal.aborted?'timeout':'engine'});
  }finally{clearTimeout(timer);active--;}
 });
 return server;
}
if(require.main===module){
 const port=Number(process.env.PORT||8788);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid pilot port');
 createGateway({engine:process.env.TABLOH_VALHALLA_LOOPBACK||undefined})
  .listen(port,'127.0.0.1',()=>console.log('Valhalla pilot gateway ready on loopback'));
}
module.exports={createGateway,routeInput};

