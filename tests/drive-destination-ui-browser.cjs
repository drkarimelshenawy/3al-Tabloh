'use strict';
// Physical Playwright clicks and real Leaflet; all external requests are intercepted.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const sources=['assets/vendor/leaflet/leaflet.js','cockpit/navigation-core.js','cockpit/routing-service.js','cockpit/hybrid-navigation.js'];
const styles=['assets/vendor/leaflet/leaflet.css','cockpit/hybrid-navigation.css','cockpit/cockpit-menus.css','cockpit/cockpit-menu-theme.css'];
const rtl=process.env.QA_RTL==='1';
const html='<!doctype html><html lang="en" dir="'+(rtl?'rtl':'ltr')+'"><head><meta charset="utf-8">'+styles.map(p=>'<link rel="stylesheet" href="/'+p+'">').join('')+
 '<style>.automotive>details{position:fixed;inset:8px;max-width:520px}.nav-destination-field input{height:44px}</style></head><body class="sovereign-ui precision-ui" data-runtime="drive"><div class="automotive"><details class="runtime-menu" id="navigationPanel" open><header class="runtime-menu-header"><h2>Navigation</h2><button class="runtime-close">Close</button></header><summary>Navigation</summary><div id="navJourney"></div><div id="navSettings"><label class="nav-destination-field">Destination <input id="navDestination"></label><select id="navMode"><option value="driving">Drive</option></select><input id="navAvoidTolls"><input id="navAvoidHighways"></div></details></div>'+sources.map(p=>'<script src="/'+p+'"></script>').join('')+'</body></html>';
const origin=[31,30],end=[31.0018,29.9992];
const points=[origin,[31,29.9992],end];
const routed={distance:270,duration:40,geometry:{type:'LineString',coordinates:points},legs:[{steps:[
 {name:'South Rd',maneuver:{type:'depart',location:origin}},{name:'East Rd',maneuver:{type:'turn',modifier:'left',location:points[1]}},{name:'End',maneuver:{type:'arrive',location:end}}
]}]};
(async()=>{
 const nativeMode=process.env.TABLOH_TEST_NATIVE_HTTP==='1';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:Number(process.env.QA_WIDTH)||420,height:Number(process.env.QA_HEIGHT)||860}});
  page.setDefaultTimeout(4000);
  let provider='error',queries=[];
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>{errors.push('Unexpected dialog: '+d.message());void d.dismiss()});
  function photonReply(raw){
   const u=new URL(raw);
   assert.equal(u.hostname,'photon.komoot.io');
   assert.deepEqual([...u.searchParams.keys()],['q','limit']);
   queries.push(u.searchParams.get('q'));
   if(provider==='error')return {status:503,data:{}};
   if(provider==='malformed')return {status:200,data:{message:'not geojson'}};
   if(provider==='correction')return {status:200,data:{features:u.searchParams.get('q')==='دمنهور'?[{properties:{name:'دمنهور',city:'البحيرة'},geometry:{type:'Point',coordinates:end}}]:[]}};
   return {status:200,data:{features:provider==='empty'?[]:[{properties:{name:'Damanhur',state:'Lake',country:'Egypt'},geometry:{type:'Point',coordinates:end}}]}};
  }
  if(nativeMode)await page.exposeFunction('testNativePhoton',options=>photonReply(options.url));
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),n=u.pathname.slice(1);
   if(u.hostname==='test.invalid'&&!n)return r.fulfill({body:html,contentType:'text/html; charset=utf-8'});
   if(u.hostname==='test.invalid'&&[...sources,...styles].includes(n))return r.fulfill({body:fs.readFileSync(n),contentType:n.endsWith('.js')?'application/javascript; charset=utf-8':'text/css; charset=utf-8'});
   if(u.hostname==='photon.komoot.io'){
    assert.equal(nativeMode,false,'Android native search must not issue a WebView request');
    const {status,data}=photonReply(r.request().url());
    return r.fulfill({status,json:data,headers:{'Access-Control-Allow-Origin':'*'}});
   }
   if(u.hostname==='router.project-osrm.org')return r.fulfill({json:{code:'Ok',routes:[routed]},headers:{'Access-Control-Allow-Origin':'*'}});
   return r.fulfill({status:404,body:''});
  });
  await page.addInitScript(nativeMode=>{
   window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',
    isPluginAvailable:n=>nativeMode&&n==='CapacitorHttp',
    Plugins:{CapacitorHttp:{get:options=>window.testNativePhoton(options)}}};
   window.TablohGpsScreen={acquireNavigation(){},releaseNavigation(){}};
   window.addEventListener('tabloh-drive-navigation-summary',e=>window.report=e.detail);
   window.fix=()=>{const fix={lat:30,lon:31,heading:180,accuracy:4,timestamp:Date.now()};window.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:{phase:'tracking',kmh:36,fix,mapFix:fix}}))};
  },nativeMode);
  await page.goto('http://test.invalid/');
  const input=page.locator('#navDestination'),status=page.locator('#navSearchStatus');
  const button=name=>page.getByRole('button',{name,exact:true});
  const searchBounds=await button('Search destination').boundingBox(),fieldBounds=await input.boundingBox();
  assert.ok(searchBounds&&fieldBounds);
  assert.ok(Math.abs(searchBounds.y-fieldBounds.y)<3,'search stays on the input row');
  assert.ok(rtl?searchBounds.x+searchBounds.width<=fieldBounds.x+1:searchBounds.x>=fieldBounds.x+fieldBounds.width-1,'search must not cover input');
  assert.equal(await button('Preview route').isVisible(),false);
  const expandBounds=await button('Expand map').boundingBox();assert.ok(expandBounds);
  assert.ok(Math.abs(expandBounds.y-fieldBounds.y)<3,'map controls share the search row');
  await page.getByText('Nearby places',{exact:true}).click();
  assert.equal(await button('Hospital').isVisible(),true);
  await page.getByText('Nearby places',{exact:true}).click();
  assert.equal(await button('Hospital').isVisible(),false);
  await button('Navigation settings').click();
  const prefs=page.getByRole('dialog',{name:'Navigation settings'});
  await prefs.waitFor({state:'visible'});
  assert.equal(await prefs.locator('#navDestination').count(),0);
  assert.equal(await prefs.getByText('Map and location',{exact:true}).count(),1);
  assert.equal(await prefs.getByText('Downloaded maps',{exact:true}).count(),1);
  assert.equal(await prefs.getByText(/send map tile areas/i).count(),0);
  await prefs.getByRole('button',{name:'Navigation audio · Full guidance',exact:true}).click();
  await prefs.getByRole('button',{name:'Mute',exact:true}).click();
  assert.equal(await prefs.getByRole('button',{name:'Navigation audio · Mute',exact:true}).getAttribute('aria-expanded'),'false');
  await page.keyboard.press('Escape');await prefs.waitFor({state:'hidden'});
  assert.equal(await button('Navigation settings').evaluate(e=>document.activeElement===e),true);
  const typed='محطة دمنهور';
  await input.fill(typed);await button('Search destination').click();await button('Search online').waitFor({state:'visible'});
  await button('Not now').click();assert.deepEqual(queries,[]);assert.equal(await input.inputValue(),typed);
  await input.press('Enter');await button('Search online').click();await button('Retry search').waitFor({state:'visible'});
  assert.deepEqual(queries,[typed]);assert.equal(await status.textContent(),'Search unavailable.');
  assert.equal(await page.getByRole('link',{name:'Search in Google Maps'}).getAttribute('href'),'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(typed));
  assert.equal(await status.evaluate(e=>e.previousElementSibling.querySelector('#navDestination')!==null),true);
  provider='malformed';await button('Retry search').click();await button('Retry search').waitFor({state:'visible'});
  assert.equal(await status.textContent(),'Search unavailable.');
  provider='empty';await button('Retry search').click();await page.waitForFunction(()=>document.querySelector('#navSearchStatus').textContent.startsWith('No matching results'));
  provider='result';await page.evaluate(()=>fix());await input.fill('دمنهور البحيرة');await button('Search destination').click();
  const result=page.getByRole('button',{name:/^Damanhur · Lake · Egypt/});
  await result.click();assert.match(await input.inputValue(),/^Damanhur · Lake · Egypt/);
  await button('Navigation settings').click();await prefs.waitFor({state:'visible'});
  await prefs.getByRole('button',{name:'Close',exact:true}).click();await prefs.waitFor({state:'hidden'});
  assert.match(await input.inputValue(),/^Damanhur · Lake · Egypt/);
  await button('Preview route').click();await page.evaluate(()=>fix());
  await button('Start guidance').waitFor({state:'visible'});
  assert.equal(await button('Preview route').isVisible(),false);
  await button('Start guidance').click();await page.waitForFunction(()=>report?.phase==='guidance');
  await button('Stop guidance').click();
  await input.fill('pin fallback');provider='error';await button('Search destination').click();await button('Retry search').waitFor({state:'visible'});
  const count=queries.length;
  await button('Choose on map').click();
  await page.locator('.tabloh-map').click({position:{x:190,y:150}});
  assert.match(await input.inputValue(),/^\d+\.\d+,\d+\.\d+$/);
  assert.equal(queries.length,count);
  await button('Expand map').click();
  const map=page.locator('.tabloh-map');
  await map.waitFor({state:'visible'});
  await button('Choose destination').click();
  assert.equal(await input.evaluate(e=>document.activeElement===e),false,'opening map/search does not focus the input');
  await input.click();
  const options=page.locator('.tabloh-map-options');
  const before=await page.viewportSize();
  await page.setViewportSize({width:before.width,height:Math.max(280,Math.floor(before.height*.65))});
  assert.ok((await map.boundingBox()).height>(await options.boundingBox()).height,'map keeps visible space while typing with a shorter viewport');
  await input.fill('دمنهوء');provider='correction';
  const beforeCorrection=queries.length;
  await button('Search destination').click();
  await page.getByRole('button',{name:/^دمنهور · البحيرة/}).waitFor({state:'visible'});
  assert.deepEqual(queries.slice(beforeCorrection,beforeCorrection+2),['دمنهوء','دمنهور']);
  assert.match(await status.textContent(),/Did you mean.+دمنهور/);
  assert.equal(await input.inputValue(),'دمنهوء');
  assert.deepEqual(errors,[]);
  console.log(nativeMode?'Android HTTP bridge simulation:':'Web fetch simulation:','PASS: first-use consent/skip; error, invalid and empty states; visible result → select → preview → start; independent pin fallback via real control clicks.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
