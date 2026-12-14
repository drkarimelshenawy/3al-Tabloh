'use strict';
const {chromium}=require('playwright'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),web=path.join(root,'dist'),native=path.join(root,'dist-android');
const dir='assets/garaj/previews/',pack='assets/garaj/preview-data/';
(async()=>{
 const names=(await fs.readdir(path.join(web,dir))).sort();
 assert.equal(names.length,96);
 const server=http.createServer(async(req,res)=>{
  const f=req.url.slice(1);
  if(!f){res.setHeader('content-type','text/html');return res.end('<script src="/assets/garaj/compact-preview.js"></script>')}
  const old=names.some(n=>dir+n===f);
  const mimes={'.js':'application/javascript','.json':'application/json','.webp':'image/webp'};
  if(!(old||f==='assets/garaj/compact-preview.js'||f===pack+'manifest.json'||names.some(n=>pack+n===f)))return res.writeHead(404).end();
  try{
   const data=await fs.readFile(path.join(old?web:native,f));
   res.setHeader('content-type',mimes[path.extname(f)]);res.end(data);
  }catch{res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const page=await browser.newPage({serviceWorkers:'block'});
  let broken=false,requests=0;
  await page.route('**/*',r=>{
   const u=r.request().url();
   if(!u.startsWith(origin+'/'))return r.abort();
   if(broken&&u.endsWith('/'+pack+names[0])){requests++;return r.fulfill({status:200,contentType:'image/webp',body:'invalid data'});}
   return r.continue();
  });
  await page.goto(origin);
  assert.equal(await page.evaluate(async files=>{
   async function rendered(url){
    const image=new Image();image.src=url;await image.decode();
    const canvas=new OffscreenCanvas(image.naturalWidth,image.naturalHeight),ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ctx.getImageData(0,0,canvas.width,canvas.height).data)));
   }
   let count=0;
   for(const name of files){
    const input='assets/garaj/previews/'+name,decoded=await TablohCompactGaraj.url(input);
    const [a,b]=await Promise.all([rendered(input),rendered(decoded)]);
    if(!a.every((v,i)=>v===b[i]))throw Error(name+' changed');
    count++;
   }
   return count;
  },names),96);
  broken=true;
  const corrupt=await browser.newPage({serviceWorkers:'block'});await corrupt.route('**/*',r=>{
   const u=r.request().url();
   if(!u.startsWith(origin+'/'))return r.abort();
   if(u.endsWith('/'+pack+names[0])){requests++;return r.fulfill({status:200,contentType:'image/webp',body:'invalid data'});}
   return r.continue();
  });
  await corrupt.goto(origin);
  for(let attempt=0;attempt<2;attempt++){
   const rejected=await corrupt.evaluate(async name=>{
    const img=document.createElement('img');document.body.append(img);
    let error=0;img.addEventListener('error',()=>error++);
    await TablohCompactGaraj.bind(img,'assets/garaj/previews/'+name);
    const refused=!img.hasAttribute('src')&&error===1;
    img.remove();return refused;
   },names[0]);
   assert.equal(rejected,true);
  }
  assert.equal(requests,2);
  console.log('PASS 96 identical local previews; corrupt local preview rejected and retried');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
