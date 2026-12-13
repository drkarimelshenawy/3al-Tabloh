'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
 const root = path.resolve(__dirname, fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html')) ? '../dist-android' : '..');
 const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
 const server = http.createServer((req,res)=>{
  const file = path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)) return res.writeHead(404).end();
  fs.readFile(file,(err,data)=>res.writeHead(err?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(err?'Not found':data));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin = 'http://127.0.0.1:'+server.address().port;
 let browser;
 try {
  browser = await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const [width,height,language] of [[390,844,'ar'],[320,568,'en'],[700,1000,'ar'],[1024,350,'ar'],[800,480,'en'],[640,240,'en'],[1366,768,'en']]){
   const page = await browser.newPage({viewport:{width,height}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
   await page.addInitScript(({language})=>{
    localStorage.setItem('3at-lang',language);
    localStorage.setItem('3al-tabloh:autohome:favorite-order:v1',JSON.stringify(['action:media','app:test.p3','action:navigation','app:test.p1']));
   },{language});
   const url=origin+'/cockpit/index.html?mode=autohome';
   await page.goto(url);
   const pins=page.locator('#autoFavorites'), nav=page.locator('.precision-sidebar');
   await nav.waitFor();
   assert.equal(await page.locator('.precision-sidebar button:visible').count(),6);
   assert.equal(await page.locator('.auto-dock:visible').count(),0);
   assert.equal(await pins.isVisible(),false,'no built-in or add buttons when empty');
   assert.equal(await page.locator('.precision-fav-edit:visible').count(),0);
   const heading=page.locator('.precision-drive-entry');
   assert.equal(await heading.getAttribute('aria-label'),language==='ar'?'وضع القيادة':'Drive Mode');
   const labels=['خرائط','موسيقى','بودكاست','أخبار','الراديو','مشغل الصوت','تطبيق آخر','سجل الرحلات'];
   await page.evaluate(labels=>{
    const data=labels.map((label,i)=>({packageName:'test.p'+i,label}));
    localStorage.setItem('3al-tabloh:drive:favorites:v1',JSON.stringify(data));
    window.dispatchEvent(new StorageEvent('storage',{key:'3al-tabloh:drive:favorites:v1'}));
   },labels);
   await pins.waitFor();
   assert.deepEqual(await pins.locator('.precision-favorite-list > button').allTextContents(),[labels[3],labels[1],...labels.filter((_,i)=>i!==3&&i!==1)]);
   const box=await page.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect().toJSON();
    const stage=document.querySelector('.auto-stage');
    const list=document.querySelector('.precision-favorite-list');
    const delta=list.clientWidth-list.scrollWidth;
    list.scrollLeft=getComputedStyle(list).direction==='rtl'?delta:-delta;
    return {nav:rect('.precision-sidebar'),map:rect('.auto-nav'),clock:rect('.precision-home-clock'),
     media:rect('.auto-media'),car:rect('.auto-vehicle'),pins:rect('#autoFavorites'),stage:rect('.auto-stage'),entry:rect('.precision-drive-entry'),
     title:rect('.auto-status>strong'),exit:rect('.auto-status>button'),pin:rect('#autoFavorites button'),scroll:list.scrollLeft,over:stage.scrollWidth-stage.clientWidth};
   });
   assert.ok(box.over<=2,JSON.stringify(box));
   assert.ok(Math.abs(box.scroll)>20,'there is horizontal overflow to browse in both text directions');
   assert.ok(box.entry.height>=44&&box.pin.height>=44&&box.pin.width>=44);
   assert.ok(box.entry.right<=box.title.left&&box.title.right<=box.exit.left);
   if(width<height){
    // Approved portrait layout: full-width navigation, clock/vehicle pair, then media and favorites.
    assert.ok(box.map.bottom<=Math.min(box.clock.top,box.car.top)+1,JSON.stringify(box));
    assert.ok(Math.abs(box.clock.top-box.car.top)<=1&&Math.abs(box.clock.height-box.car.height)<=1&&box.clock.right<=box.car.left+1,JSON.stringify(box));
    assert.ok(Math.max(box.clock.bottom,box.car.bottom)<=box.media.top+1&&box.media.bottom<=box.pins.top+1,JSON.stringify(box));
    assert.ok(box.stage.bottom<=box.nav.top&&box.map.width>=box.stage.width*.94);
    assert.ok(await page.locator('.auto-nav .navigation-tools button').first().isVisible());
   }else{
    assert.ok(box.nav.right<=box.stage.left&&box.car.right<=box.pins.left&&box.pins.right<=box.media.left);
    assert.ok(box.pins.width<=390&&box.pins.bottom<=box.stage.bottom);
   }
   if(process.env.TABLOH_AUTOHOME_CAPTURES&&[390,1024].includes(width)){
    await page.locator('.precision-favorite-list').evaluate(n=>n.scrollLeft=0);
    await page.screenshot({path:path.join(process.env.TABLOH_AUTOHOME_CAPTURES,'autohome-'+width+'.png')});
   }
   if(width===390){
    await heading.click();
    await page.waitForURL('**/cockpit/index.html?mode=drive');
    await page.locator('body[data-runtime=drive] .auto-stage').waitFor();
    assert.equal(await page.locator('.precision-drive-entry,.precision-sidebar').count(),0);
    assert.equal(await page.locator('#autoFavorites:visible').count(),0);
   }
   assert.deepEqual(errors,[]);
   await page.close();
  }
  // Android app-list contract: use a mocked bridge, not a physical device.
  const native=await browser.newPage({viewport:{width:390,height:844}});
  await native.addInitScript(()=>{
   localStorage.setItem('3at-lang','en');
   window.appLaunches=[];
   window.fakeDrive={listApps:async()=>({apps:[{packageName:'test.radio',label:'Radio'},{packageName:'test.maps',label:'Maps'}]}),
    launchApp:async({packageName})=>appLaunches.push(packageName)};
  });
  await native.route('**/drive-runtime.js?*',async route=>{
   const response=await route.fetch();
   await route.fulfill({response,body:'window.Capacitor={isNativePlatform:()=>true,Plugins:{TablohDrive:window.fakeDrive}};\n'+await response.text()});
  });
  await native.route('**/*',route=>route.request().url().startsWith(origin)?route.fallback():route.abort());
  await native.goto(origin+'/cockpit/index.html?mode=autohome');
  await native.locator('.precision-sidebar [data-auto-action="apps"]').click();
  await native.locator('#driveAppsPanel[open]').waitFor();
  await native.getByRole('button',{name:'Manage apps',exact:true}).click();
  const drawer=native.locator('#driveAppsPanel');
  await drawer.getByRole('button',{name:'Radio',exact:true}).waitFor();
  for(const app of ['Radio','Maps']){
   await drawer.getByRole('button',{name:'Options for '+app,exact:true}).click();
   const menu=native.getByRole('dialog').filter({has:native.getByRole('heading',{name:app,exact:true})});
   await menu.getByRole('button',{name:'Add to favorites',exact:true}).click();
   await menu.waitFor({state:'hidden'});
   assert.equal(await drawer.locator('.drive-app-favorite').filter({hasNotText:'☆'}).count(),app==='Radio'?1:2);
  }
  await native.locator('.precision-fav-edit').click();
  await native.getByRole('button',{name:'Move up Maps',exact:true}).click();
  await native.getByRole('button',{name:'Done',exact:true}).click();
  await native.locator('#driveAppsPanel .runtime-close').click();
  assert.deepEqual(await native.locator('#autoFavorites button').allTextContents(),['Maps','Radio']);
  await native.locator('#autoFavorites').getByRole('button',{name:'Radio',exact:true}).click();
  assert.deepEqual(await native.evaluate(()=>appLaunches),['test.radio']);
  await native.reload();
  await native.locator('#autoFavorites').waitFor();
  assert.deepEqual(await native.locator('#autoFavorites button').allTextContents(),['Maps','Radio']);
  console.log('AutoHome: seven viewport checks, direct Drive entry, pinned app order, scrolling, Android bridge mock');
 } finally {await browser?.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
