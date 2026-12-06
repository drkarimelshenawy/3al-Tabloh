'use strict';
// Exact cockpit entry QA. Runs against the intended native web asset bundle if present.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const dist=path.resolve(process.env.TABLOH_COCKPIT_ROOT||path.join(__dirname,fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html'))?'../dist-android':'..'));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
(async()=>{
 const server=http.createServer((req,res)=>{
  const filename=path.resolve(dist,'.'+new URL(req.url,'http://localhost').pathname);
  if(!filename.startsWith(dist+path.sep)){res.writeHead(404).end();return}
  fs.readFile(filename,(err,data)=>res.writeHead(err?404:200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream'}).end(err?'Not found':data));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try {
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const base='http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode=';
  for(const [mode,selector] of [['drive','.tabloh-startup-photo'],['autohome','.tabloh-home-boot-core']]){
   const page=await browser.newPage({viewport:{width:1024,height:350},serviceWorkers:'block'});
   await page.addInitScript(()=>document.addEventListener('tabloh-startup-complete',()=>{globalThis.introFinished=(globalThis.introFinished||0)+1}));
   await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
   await page.goto(base+mode,{waitUntil:'domcontentloaded'});
   const overlay=page.locator('#tabloh-startup[data-kind='+mode+'].is-playing');
   const piece=overlay.locator(selector);
   await piece.waitFor({state:'attached',timeout:1500});
   const before=await piece.evaluate(n=>getComputedStyle(n).transform);
   await page.waitForFunction(({selector,before})=>{const el=document.querySelector('#tabloh-startup '+selector);return el&&getComputedStyle(el).transform!==before},{selector,before},{timeout:1300});
   await page.waitForFunction(()=>window.introFinished===1,null,{timeout:3500});
   assert.equal(await page.locator('#tabloh-startup').count(),0);
   assert.equal(await page.locator('body').getAttribute('data-runtime'),mode);
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.goto(base+mode,{waitUntil:'domcontentloaded'});
   assert.equal(await page.locator('#tabloh-startup').count(),0);
   assert.equal(await page.locator('body').getAttribute('data-runtime'),mode);
   await page.close();
  }
  console.log('PASS Drive optical movement, AutoHome startup, once-only completion, and reduced-motion bypass');
 } finally {await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
