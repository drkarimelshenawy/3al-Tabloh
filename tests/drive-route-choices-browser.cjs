'use strict';
// Playwright smoke: actual Drive Mode entry points and Leaflet drawing; MapLibre bridge mocked.
const { chromium }=require('playwright');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const app=process.env.TABLOH_ROOT||process.cwd(), deps=process.env.TABLOH_ASSETS||app;
const scripts=['assets/vendor/leaflet/leaflet.js','cockpit/navigation-core.js','cockpit/routing-service.js','cockpit/hybrid-navigation.js'];
const styles=['assets/vendor/leaflet/leaflet.css','cockpit/cockpit-menus.css','cockpit/cockpit-menu-theme.css','cockpit/hybrid-navigation.css'];
const origin=[31,30], end=[31.002,30], first=[31,29.998], second=[31,30.002];
function route(mid,distance,duration){return {distance,duration,geometry:{type:'LineString',coordinates:[origin,mid,[end[0],mid[1]],end]},legs:[{steps:[{name:'Start',maneuver:{type:'depart',location:origin}},{name:'Road',maneuver:{type:'turn',modifier:'left',location:mid}},{name:'End',maneuver:{type:'arrive',location:end}}]}]};}
const primary=route(first,650,120), alternate=route(second,750,180);
const html='<html lang="en"><head><meta charset="utf-8">'+styles.map(f=>'<link rel="stylesheet" href="/'+f+'">').join('')+'<style>.automotive>details{inset:8px}</style></head><body class="sovereign-ui precision-ui" data-runtime="drive"><div class="automotive"><details class="runtime-menu" id="navigationPanel" open><summary>Navigation</summary><div id="navJourney"></div><div id="navSettings"><label class="nav-destination-field"><input id="navDestination"></label><select id="navMode"><option value="driving">Drive</option></select><input id="navAvoidTolls"><input id="navAvoidHighways"></div></details></div>'+scripts.map(f=>'<script src="/'+f+'"></script>').join('')+'</body></html>';
const load=f=>fs.readFileSync(fs.existsSync(path.join(app,f))?path.join(app,f):path.join(deps,f));
async function verify(browser,native){
 const page=await browser.newPage({viewport:{width:native?900:420,height:native?500:840}});
 const errors=[];page.on('pageerror',e=>errors.push(e.stack));page.setDefaultTimeout(5000);
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),f=u.pathname.slice(1);
  if(u.hostname==='test.invalid'&&(!f||scripts.includes(f)||styles.includes(f)))return r.fulfill(!f?{contentType:'text/html; charset=utf-8',body:html}:{contentType:f.endsWith('.js')?'application/javascript; charset=utf-8':'text/css; charset=utf-8',body:load(f)+ (f==='assets/vendor/leaflet/leaflet.js'?'\n;(function(){const map=L.map;L.map=function(){return window.testLeaflet=map.apply(this,arguments)}})();':'')});
  if(u.hostname==='router.project-osrm.org'){
   assert.equal(u.searchParams.get('alternatives'),'true');
   return r.fulfill({json:{code:'Ok',routes:[primary,primary,alternate]},headers:{'Access-Control-Allow-Origin':'*'}});
  }
  return r.fulfill({status:404,body:''});
 });
 await page.addInitScript(native=>{
   localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
   if(native)localStorage.setItem('tabloh-driving-map-renderer-v1','maplibre');
   const handlers={},draws=[];window.draws=draws;window.mapChoose=p=>handlers.mapChooseRoute?.(p);
   const plugin={addListener:async(n,fn)=>{handlers[n]=fn;return{remove(){}}},updateMap:async p=>{if(p.operation==='draw')draws.push(p)},routingProviders:async()=>({osrmBase:'https://router.project-osrm.org'})};
   window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',isPluginAvailable:()=>native,registerPlugin:()=>plugin};
   window.TablohGpsScreen={acquireNavigation(){},releaseNavigation(){}};
   window.addEventListener('tabloh-drive-navigation-summary',e=>window.report=e.detail);
   window.fix=(lat=30)=>{const fix={lat,lon:31,heading:180,accuracy:4,timestamp:Date.now()};window.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:{phase:'tracking',kmh:36,fix,mapFix:fix}}))};
 },native);
 try{
  await page.goto('http://test.invalid/');
  const button=name=>page.getByRole('button',{name,exact:true});
  await page.locator('#navDestination').fill('30,31.002');await button('Search destination').click();
  await page.evaluate(()=>fix());await button('Preview route').click();await page.evaluate(()=>fix());
  const choices=page.locator('#tabloh-route-choices'),cards=choices.locator('button');
  await cards.first().waitFor();assert.equal(await cards.count(),2,'duplicate route geometry must not appear');
  const firstCard=choices.getByRole('button',{name:'2 min · 650 m',exact:true}),secondCard=choices.getByRole('button',{name:'3 min · 750 m',exact:true});
  assert.equal(await firstCard.getAttribute('aria-pressed'),'true');
  if(native){
   await button('Expand map').click();
   if(!await choices.isVisible())await button('Routes').click();
   await page.waitForFunction(()=>draws.some(p=>p.alternatives?.length));
   const candidate=await page.evaluate(()=>draws.findLast(p=>p.alternatives?.length)?.alternatives[0]);
   assert.equal(candidate.index,1);
   await page.evaluate((p)=>mapChoose(p),candidate);
  }else{
   const alternativeXY=await page.evaluate(()=>{const p=testLeaflet.latLngToContainerPoint([30.002,31.001]);return {x:p.x,y:p.y}});
   await page.locator('.tabloh-map').click({position:alternativeXY});
  }
  assert.equal(await secondCard.getAttribute('aria-pressed'),'true','line tap must switch choice');
  await firstCard.click();assert.equal(await firstCard.getAttribute('aria-pressed'),'true','card click switches back');
  await button('Start guidance').first().click();
  await page.waitForFunction(()=>report.phase==='guidance');
  assert.equal(await choices.isVisible(),false,'hide comparison after start');
  if(native){
   assert.ok(await page.evaluate(()=>draws.findLast(p=>p.alternatives)?.alternatives.length===0));
   await page.evaluate(()=>fix(29.999));
   await page.waitForFunction(()=>draws.some(p=>p.routeProgress>0),'native progress must flow from fixes');
  }else{
   await page.evaluate(()=>fix(29.999));
   await page.waitForFunction(()=>Object.values(testLeaflet._layers).some(l=>l.options?.color==='#798995'&&l.options?.weight===5));
  }
  await button('Routes').click();await choices.waitFor();
  assert.deepEqual(errors,[]);
  console.log(native?'MapLibre Android bridge simulation PASS':'Leaflet physical line/card clicks PASS');
 }finally{if(errors.length)console.error(errors);await page.close()}
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{await verify(browser,false);await verify(browser,true)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
