'use strict';
const { chromium } = require('playwright');
const fs=require('node:fs/promises'), path=require('node:path'), http=require('node:http'); const exportRoot=path.resolve(process.argv[2]||'');
if(!process.argv[2])throw Error('Usage: node scripts/garage-preview/capture.cjs <empty-render-dir>');
const dir=path.resolve('assets/garaj/previews');
const server=http.createServer(async(req,res)=>{
 const name=req.url.slice(1);
 if(!/^[a-z-]+[0-9a-f]{6}\.webp$/.test(name)){res.setHeader('content-type','text/html');res.end('<title>Local test</title>');return;}
 res.setHeader('content-type','image/webp');res.end(await fs.readFile(path.join(dir,name)));
});
(async()=>{
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
try{
const ctx=await browser.newContext();await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
const page=await ctx.newPage();await page.goto(origin);
await fs.mkdir(exportRoot,{recursive:true});if((await fs.readdir(exportRoot)).length)throw Error('Use an empty render folder');const names=(await fs.readdir(dir)).filter(n=>n.endsWith('.webp'));
for(const name of names){
 const data=await page.evaluate(async name=>{
  async function digest(b){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')}
  const i=new Image();i.src='/'+name;await i.decode();
  const w=i.naturalWidth,h=i.naturalHeight,c=new OffscreenCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);
  return await new Promise((resolve,reject)=>{c.convertToBlob().then(b=>{const f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.onerror=reject;f.readAsDataURL(b)},reject)});
 },name);
 await fs.writeFile(path.join(exportRoot,name+'.png'),Buffer.from(data,'base64'));

}
console.log('Captured '+names.length+' local browser previews');
}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
