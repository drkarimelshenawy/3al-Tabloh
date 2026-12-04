'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const path=require('node:path'),http=require('node:http');
(async()=>{
 const dist=path.resolve(__dirname,'..',fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html'))?'dist-android':'.');
 const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webp':'image/webp'};
 const server=http.createServer((req,res)=>{
  const filename=path.resolve(dist,'.'+new URL(req.url,'http://localhost').pathname);
  if(!filename.startsWith(dist+path.sep)){res.writeHead(404).end();return}
  fs.readFile(filename,(err,data)=>res.writeHead(err?404:200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream'}).end(err?'Not Found':data));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try {
  browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
  for(const [mode,width,height,en] of [['drive',1160,570,false],['autohome',390,844,true]]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.addInitScript(en=>{if(en)localStorage.setItem('3at-lang','en')},en);
   await page.goto('http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode='+mode);
   const tile=page.locator('.auto-nav .drive-route-caption');
   await tile.waitFor();
   assert.match(await tile.textContent(),en?/No route selected/:/لم يتم اختيار مسار/);
   assert.equal(await page.locator('.drive-route-line').count(),0);
   const points=[{lat:30.03,lon:31.20},{lat:30.03,lon:31.22},{lat:30.045,lon:31.226},{lat:30.045,lon:31.241}];
   const publish=(phase,more={})=>page.evaluate(detail=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail})),{phase,points,...more});
   await publish('preview',{destination:en?'Cairo test track':'مسار تجربة في القاهرة'});
   await page.locator('.drive-route-path').waitFor();
   assert.equal(await page.locator('.drive-route-point').count(),2);
   assert.equal(await page.locator('.nav-compass').getAttribute('data-route-phase'),'preview');
   assert.match(await tile.textContent(),en?/Cairo test track/:/مسار تجربة/);
   if(process.env.TABLOH_QA_CAPTURE_DIR){fs.mkdirSync(process.env.TABLOH_QA_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.TABLOH_QA_CAPTURE_DIR,mode+'-sample-route.png')})}
   await publish('guidance',{instruction:en?'Turn left':'لف شمال',distanceLabel:en?'120 m':'١٢٠ م'});
   assert.match(await tile.textContent(),en?/120 m.*Turn left/:/١٢٠ م.*لف شمال/);
   await publish('waiting');
   assert.match(await tile.textContent(),/GPS/);
   await publish('idle');
   assert.equal(await page.locator('.drive-route-line').count(),0);
   await page.locator('.auto-nav .nav-compass').press('Enter');
   assert.equal(await page.locator('#navigationPanel').evaluate(p=>p.open),true);
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{await browser?.close();server.close()}
 console.log('PASS actual Drive Mode and AutoHome route cards, portrait/landscape, Arabic/English and keyboard entry');
})().catch(e=>{console.error(e);process.exitCode=1});
