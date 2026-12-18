'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const base=process.env.TABLOH_ROOT||process.cwd();
const candidate=process.env.TABLOH_CANDIDATE||base;
const src=['assets/vendor/leaflet/leaflet.js','cockpit/navigation-core.js','cockpit/routing-service.js','cockpit/hybrid-navigation.js'];
const styles=['assets/vendor/leaflet/leaflet.css','cockpit/hybrid-navigation.css','cockpit/cockpit-menus.css','cockpit/cockpit-menu-theme.css'];
const html=`<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8">${styles.map(f=>'<link rel="stylesheet" href="/'+f+'">').join('')}<style>body{margin:0}.automotive>details{position:fixed;inset:8px;max-width:520px}</style></head><body class="precision-ui sovereign-ui" data-runtime="drive"><div class="automotive"><details class="runtime-menu" id="navigationPanel" open><header class="runtime-menu-header"><h2>Navigation</h2><button class="runtime-close">Close</button></header><summary>Navigation</summary><div id="navJourney"></div><div id="navSettings"><label class="nav-destination-field">Destination <input id="navDestination" type="text"></label><select id="navMode"><option value="driving">Drive</option></select><input id="navAvoidTolls"><input id="navAvoidHighways"></div></details></div>${src.map(f=>'<script src="/'+f+'"></script>').join('')}</body></html>`;
const synthetic=Array.from({length:8},(_,i)=>({properties:{name:'Mock destination '+i,city:'Example city'},geometry:{type:'Point',coordinates:[31.22+i/100,30.04+i/100]}}));
function intersects(a,b){return a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y}
async function run(browser,viewport,native) {
 const page=await browser.newPage({viewport});
 page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),name=u.pathname.slice(1);
  if(u.hostname==='test.invalid'&&!name)return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(u.hostname==='test.invalid'&&[...src,...styles].includes(name)){
   const folder=name.startsWith('cockpit/hybrid-navigation.')?candidate:base;
   return route.fulfill({body:fs.readFileSync(path.join(folder,name)),contentType:name.endsWith('.js')?'application/javascript':'text/css'});
  }
  if(u.hostname==='photon.komoot.io')return route.fulfill({json:{features:synthetic},headers:{'Access-Control-Allow-Origin':'*'}});
  if(u.hostname==='tile.openstreetmap.org')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#aaa"/></svg>'});
  return route.fulfill({status:404,body:''});
 });
 await page.addInitScript(native=>{
  localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
  localStorage.setItem('tabloh-driving-map-renderer-v1',native?'maplibre':'leaflet');
  const plugin={updateMap:async payload=>{if(payload.operation==='layout')window.nativeRect=payload;return{}},addListener:async()=>({remove(){}}),routingProviders:async()=>({})};
  window.Capacitor={getPlatform:()=>native?'android':'web',isNativePlatform:()=>native,isPluginAvailable:id=>native&&id==='TablohNavigation',registerPlugin:()=>plugin};
  if(native)window.TablohDriveNative={plugin:()=>plugin};
  window.TablohGpsScreen={acquireNavigation(){},releaseNavigation(){},startIfGranted:async()=>true};
 },native);
 try{
  await page.goto('https://test.invalid/');
  const nav=page.locator('#navigationPanel');
  await nav.getByRole('button',{name:'Expand map',exact:true}).click();
  const map=nav.locator('.tabloh-map'),picker=nav.locator('.tabloh-map-options'),input=nav.locator('#navDestination');
  await nav.getByRole('button',{name:'Where to?',exact:true}).click();
  const measure=async populated=>{
   const a=await picker.boundingBox(),b=await map.boundingBox();
   assert.ok(a&&b);
   assert.equal(await input.isVisible(),true);
   assert.equal(await picker.evaluate(e=>e.scrollHeight<=e.clientHeight),true,'picker itself is not a scrolling drawer');
   assert.ok(a.height<viewport.height*(populated?.48:.22),'search picker does not occupy most of the display');
   const overlapArea=intersects(a,b)?(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*(Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)):0;
   assert.ok(b.height*b.width-overlapArea>(native?.50:.62)*viewport.width*viewport.height,'map remains the main visual surface');
   if(native){
    await page.waitForFunction(box=>{
     const r=window.nativeRect;return r&&Math.abs(r.top-box.y)<2&&Math.abs(r.left-box.x)<2&&Math.abs(r.right-(box.x+box.width))<2;
    },b);
    const r=await page.evaluate(()=>window.nativeRect);
    assert.ok(!intersects(a,{x:r.left,y:r.top,width:r.right-r.left,height:r.bottom-r.top}),'native surface does not cover search hit targets');
   }
   assert.match(await input.evaluate(e=>getComputedStyle(e).color),/255, 255, 255/);
   return Math.round(100*(b.height*b.width-overlapArea)/(viewport.width*viewport.height));
  };
  await measure(false);
  await input.fill('Mock destination');
  await nav.getByRole('button',{name:'Search destination',exact:true}).click();
  const results=nav.locator('.tabloh-nav-results').first();
  await results.locator('button').first().waitFor();
  const visible=await measure(true);
  assert.ok(await results.evaluate(e=>e.scrollHeight>e.clientHeight&&getComputedStyle(e).overflowY==='auto'),'results have their own bounded scrolling area');
  const first=results.locator('button').first();
  const toggle=nav.getByRole('button',{name:'Search options and places',exact:true});
  await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.equal(await nav.getByText('Nearby places',{exact:true}).isVisible(),true);
  await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await first.click();assert.match(await input.inputValue(),/Mock destination/);
  assert.deepEqual(errors,[]);
  console.log('PASS',native?'MapLibre bridge':'Leaflet UI',viewport.width,viewport.height,visible+'% map with populated results');
 }finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{for(const native of [false,true])for(const viewport of [{width:390,height:844},{width:873,height:403}])await run(browser,viewport,native)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

