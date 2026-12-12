'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.SHOTS;
async function run(browser,native,width,height){
 const page=await browser.newPage({viewport:{width,height}});
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(isNative=>{
  localStorage.setItem('3at-lang',isNative?'ar':'en');
  if(isNative)window.Capacitor={getPlatform:()=> 'android',Plugins:{TablohOfflineTrip:{
   async storageSummary(){return {schema:1,apkArchiveBytes:87918971,mapBytes:16000000,routingBytes:24000000,partialBytes:0,readyPackages:1,availableBytes:1200000000};},
   async appStorageStats(){return {appBytes:128000000,dataBytes:45000000,cacheBytes:2500000};}
  }}};
 },native);
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());requests.push(u);
  if(u.hostname!=='content-fixture.invalid')return route.abort();
  const allowed=['content/index.html','content/content.css','content/content.js','assets/tabloh-asset-manager.js','assets/tabloh-garage-content.js','assets/active-vehicle.js','assets/icon-192.png'];
  const wanted=u.pathname.slice(1);
  if(!allowed.includes(wanted)||!fs.existsSync(path.join(root,wanted)))return route.fulfill({status:404,body:''});
  const file=path.join(root,wanted);const contentType=file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css':file.endsWith('.js')?'application/javascript':'image/png';
  return route.fulfill({path:file,contentType});
 });
 try{
  await page.goto('https://content-fixture.invalid/content/index.html');
  await page.getByRole('heading',{name:native?'رسم سيارة سيدان أزرق':'Blue sedan illustration'}).waitFor();
  assert.equal(await page.locator('#asset-list article').count(),1);
  assert.equal(requests.some(u=>u.pathname.includes('/downloads/')),false,'assets are not downloaded just by opening the catalogue');
  assert.equal(await page.locator('#native-maps-link').isVisible(),native);
  assert.equal(await page.getByRole('link',{name:native?'رجوع للإعدادات':'Back to settings'}).getAttribute('href'),'../index.html#/settings');
  if(out&&native)await page.screenshot({path:path.join(out,'01-content-portrait.png'),fullPage:true});
  await page.getByRole('button',{name:native?'إدارة المساحة':'Storage',exact:true}).click();
  await page.locator('#storage-grid dd').first().waitFor();
  if(native){
   assert.match(await page.locator('#storage-grid').textContent(),/شاملة الكاش/);
   assert.equal(await page.locator('#storage-grid dd').last().textContent(),'١٬١٤٤٫٤١ MiB');
  }else{
   assert.ok((await page.locator('#storage-grid dd').allTextContents()).includes('Unavailable'));
  }
  assert.equal(await page.getByRole('button',{name:/حذف|clear|remove/i}).count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'fits viewport');
  assert.ok(requests.every(u=>u.hostname==='content-fixture.invalid'),'no external requests');
  assert.deepEqual(errors,[]);
  if(out&&native)await page.screenshot({path:path.join(out,'02-storage-portrait.png'),fullPage:true});
  console.log((native?'Mock Android metrics':'Ordinary browser without device metrics')+' · '+width+'×'+height+' passed');
 }finally{await page.close()}
}

async function runGaragePilot(browser){
 const context=await browser.newContext({serviceWorkers:'block'});
 const page=await context.newPage(),origin='https://garage-pilot.invalid';
 const asset='content/downloads/garage-sedan-blue-v1.png',fallback='assets/car-sedan-generic.jpg';
 const png=fs.readFileSync(path.join(root,asset));
 const errors=[];let downloads=0,behavior='drop';
 page.on('pageerror',e=>errors.push(e.message));
 const source=fs.readFileSync(path.join(root,'src/app/04-maintenance-ui.part'),'utf8');
 for(const token of ['tabloh-garage-bay','vehicle-card-media','data-view="${id}"','list-photo'])assert.ok(source.includes(token),token);
 const card=id=>'<article class="vehicle-card tabloh-garage-bay"><div class="vehicle-card-media"><div class="vehicle-photo default-car list-photo"><img src="/'+fallback+'" alt="Car"></div></div><button data-view="'+id+'">View</button></article>';
 const garageHtml='<!doctype html><html lang="en"><body>'+card('car-a')+card('car-b')+
  '<script src="/assets/tabloh-asset-manager.js"></script><script src="/assets/tabloh-garage-content.js"></script>'+
  '<script src="/assets/garaj-pro-ui.js"></script><script>TablohGarajProUI.decorate(document)</script></body></html>';
 const allowed=new Set(['content/index.html','content/content.css','content/content.js',
 'assets/tabloh-asset-manager.js','assets/tabloh-garage-content.js','assets/active-vehicle.js','assets/garaj-pro-ui.js']);
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  const wanted=u.pathname.slice(1);
  if(wanted===asset){
   downloads++;if(behavior==='drop')return route.abort();
   const body=Buffer.from(png);if(behavior==='bad')body[body.length-24]^=1;
   return route.fulfill({status:200,contentType:'image/png',body});
  }
  if(wanted==='index.html')return route.fulfill({contentType:'text/html',body:garageHtml});
  if(wanted===fallback)return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/u3YAAAAASUVORK5CYII=','base64')});
  if(!allowed.has(wanted))return route.fulfill({status:404,body:''});
  return route.fulfill({path:path.join(root,wanted),contentType:wanted.endsWith('.html')?'text/html':wanted.endsWith('.css')?'text/css':'application/javascript'});
 });
 const content=origin+'/content/index.html',garage=origin+'/index.html#/cars';
 const choose='Use for current car', reset='Restore default image';
 const download=()=>page.getByRole('button',{name:'Download',exact:true});
 const image=id=>page.locator('article').filter({has:page.locator('[data-view="'+id+'"]')}).locator('img');
 async function fallbackInGarage(){
  await page.goto(garage);assert.equal(await image('car-a').getAttribute('src'),'/'+fallback);
  assert.equal(await image('car-b').getAttribute('src'),'/'+fallback);
 }
 try{
  await page.addInitScript(()=>localStorage.setItem('3at-lang','en'));
  await page.goto(content);await download().waitFor();
  assert.equal(downloads,0);
  await page.evaluate(()=>new Promise((resolve,reject)=>{
   const q=indexedDB.open('3alTablohDB',1);
   q.onupgradeneeded=()=>{q.result.createObjectStore('vehicles',{keyPath:'id'});q.result.createObjectStore('settings',{keyPath:'id'});};
   q.onerror=()=>reject(q.error);q.onsuccess=()=>{
    const tx=q.result.transaction(['vehicles','settings'],'readwrite');
    tx.objectStore('vehicles').put({id:'car-a',vehicleKind:'car',status:'active'});
    tx.objectStore('vehicles').put({id:'car-b',vehicleKind:'car',status:'inactive'});
    tx.objectStore('settings').put({id:'activeVehicleId',value:'car-a'});
    tx.oncomplete=()=>{q.result.close();resolve();};tx.onabort=()=>reject(tx.error);
   };
  }));
  await download().click();await page.getByText('The operation did not complete. You can retry.').waitFor();
  assert.equal(await page.getByRole('button',{name:choose}).count(),0);
  await fallbackInGarage();
  behavior='bad';await page.goto(content);await download().click();
  await page.getByText('File verification failed. The previous copy was not changed.').waitFor();
  assert.equal(await page.getByRole('button',{name:choose}).count(),0);
  await fallbackInGarage();
  behavior='good';await page.goto(content);await download().click();
  await page.getByRole('button',{name:choose}).click();
  await page.getByText('Illustration selected for the current car. Open the Garage to see it.').waitFor();
  assert.equal(await page.getByRole('button',{name:'Remove content'}).isDisabled(),true);
  await page.getByRole('link',{name:'Open Garage'}).click();
  await page.locator('img[data-optional-garage-image="garage-sedan-blue"]').waitFor();
  assert.equal(await image('car-a').evaluate(img=>img.complete&&img.naturalWidth===384),true);
  assert.equal(await image('car-b').getAttribute('src'),'/'+fallback);
  const attempted=downloads;behavior='drop';await context.setOffline(true);
  await page.reload();await page.locator('img[data-optional-garage-image="garage-sedan-blue"]').waitFor();
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  assert.equal(downloads,attempted,'Garage reload used the verified local blob without requesting the download');
  await context.setOffline(false);await page.goto(content);
  await page.getByRole('button',{name:reset}).click();
  await page.getByRole('button',{name:reset}).waitFor({state:'detached'});
  assert.equal(await page.getByRole('button',{name:'Remove content'}).isEnabled(),true);
  await fallbackInGarage();assert.deepEqual(errors,[]);
  console.log('Garage pilot: failed and tampered downloads, opt-in, offline reload, per-vehicle scope and reset passed');
 }finally{await context.close();}
}
(async()=>{if(out)fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{await run(b,true,390,844);await run(b,false,930,540);await runGaragePilot(b);}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
