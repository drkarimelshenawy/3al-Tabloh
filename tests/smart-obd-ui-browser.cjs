'use strict';
/* Browser smoke test: local package only, mocked Garage context, no live vehicle. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+url.pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(404).end();return}
  try{const body=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(body)}
  catch{if(!res.headersSent)res.writeHead(404);res.end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
  const origin='http://127.0.0.1:'+server.address().port;
  for(const [lang,theme,width,height] of [['ar','dark',360,800],['en','light',1200,920]]){
   const p=await browser.newPage({viewport:{width,height}}),errors=[],outside=[];
   let catalogGets=0;
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(!r.url().startsWith(origin))outside.push(r.url())});
   await p.addInitScript(({lang,theme})=>{
    localStorage.setItem('3at-lang',lang);localStorage.setItem('3at-theme',theme);
    if(lang==='ar'){
     const probe={calls:0,connects:0};
     globalThis.obdProbe=probe;
     globalThis.Capacitor={isNativePlatform:()=>true,isPluginAvailable:n=>n==='TablohObdWifi',Plugins:{TablohObdWifi:{
      connectionStatus:async()=>{probe.calls++;return {connected:true}},
      connect:async()=>{probe.connects++;throw Error('unexpected connection')}
     }}};
    }
   },{lang,theme});
   await p.route('**/assets/active-vehicle.js',r=>r.fulfill({contentType:'application/javascript',body:"globalThis.TablohActiveVehicle={open:async()=>({close(){}}),list:async()=>({active:{name:'QA vehicle'}})};"}));
   await p.route('**/diagnostics/codes.json',r=>{catalogGets++;return r.continue()});
   await p.goto(origin+'/diagnostics/index.html');
   await p.getByText('QA vehicle',{exact:true}).waitFor();
   assert.equal(await p.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
   assert.equal(await p.locator('html').getAttribute('data-app-theme'),theme);
   assert.ok(await p.locator('h1').isVisible());
   if(lang==='ar'){
    await p.getByText('المحوّل متصل',{exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>obdProbe.connects),0);
    assert.ok(await p.evaluate(()=>obdProbe.calls)>0);
   }else await p.getByText('Connection in the Android app',{exact:true}).waitFor();
   assert.equal(catalogGets,0,'do not request library on landing');
   assert.equal(await p.locator('.obd-hero .obd-primary').getAttribute('href'),'../cockpit/index.html?mode=drive&panel=obd');
   assert.ok(await p.locator('#smart-obd-report-hub').count());
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
   const input=p.locator('#q');
   await p.getByRole('button',{name:'P0420',exact:true}).click();
   await p.locator('.result code').first().waitFor();
   assert.equal(await p.locator('.result code').first().textContent(),'P0420');
   assert.equal(catalogGets,1);
   assert.equal(await p.locator('.result .description').first().getAttribute('lang'),lang);
   const details=p.locator('.result').first().locator('details');
   await details.locator('summary').click();
   await details.getByText(lang==='ar'?'التفسير':'Explanation',{exact:true}).waitFor();
   assert.ok(await details.locator('.obd-result-detail-body p').first().isVisible());
   await p.locator('[data-system="B"]').click();
   await p.locator('.result').waitFor({state:'detached'});
   assert.equal(await p.locator('[data-system="B"]').getAttribute('aria-pressed'),'true');
   await p.locator('#clear').click();
   assert.equal(await input.inputValue(),'');
   assert.equal(await p.locator('[data-system="all"]').getAttribute('aria-pressed'),'true');
   if(lang==='en'){
    await p.reload();
    await p.route('**/diagnostics/codes.json',r=>r.abort(),{times:1});
    await input.fill('P0300');
    await p.getByRole('button',{name:'Retry',exact:true}).click();
    await p.locator('.result code').first().waitFor();
    assert.equal(await p.locator('.result code').first().textContent(),'P0300');
   }
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
   await p.close();
  }
  console.log('PASS Smart OBD center AR/EN, dark/light, responsive, offline-only search, filter, retry, and Garage context');
 }finally{if(browser)await browser.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
