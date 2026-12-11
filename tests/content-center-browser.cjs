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
  const allowed=['content/index.html','content/content.css','content/content.js','assets/tabloh-asset-manager.js','assets/icon-192.png'];
  const wanted=u.pathname.slice(1);
  if(!allowed.includes(wanted)||!fs.existsSync(path.join(root,wanted)))return route.fulfill({status:404,body:''});
  const file=path.join(root,wanted);const contentType=file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css':file.endsWith('.js')?'application/javascript':'image/png';
  return route.fulfill({path:file,contentType});
 });
 try{
  await page.goto('https://content-fixture.invalid/content/index.html');
  await page.getByText(native?/مفيش محتوى اختياري منشور/:/No optional content is published/).waitFor();
  assert.equal(await page.locator('#asset-list article').count(),0);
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
(async()=>{if(out)fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{await run(b,true,390,844);await run(b,false,930,540);}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
