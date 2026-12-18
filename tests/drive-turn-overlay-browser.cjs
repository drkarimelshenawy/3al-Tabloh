'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const styles=['precision-ui.css','drive-responsive.css','cockpit-v4.css','map-heading.css'].map(x=>'cockpit/'+x);
const script='cockpit/drive-route-card.js';
const html=lang=>`<!doctype html><html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}"><head><meta charset="utf-8">${styles.map(p=>'<link rel="stylesheet" href="/'+p+'">').join('')}<style>body{margin:0}.precision-ui[data-runtime=drive] .auto-nav .nav-compass{position:relative;display:block;width:54vw!important;height:68vh!important;max-height:none!important;overflow:hidden}@media(orientation:portrait){.precision-ui[data-runtime=drive] .auto-nav .nav-compass{width:95vw!important;height:34vh!important}}.leaflet-control{position:absolute}.leaflet-control-zoom{position:absolute;top:0;left:10px;width:36px;height:65px}.leaflet-top.leaflet-left{position:absolute;left:0}.navigation-tools{position:absolute;right:6px;top:6px}.cockpit-v4-map-recenter{position:absolute;right:4px;bottom:22px}</style></head><body data-runtime="drive" class="precision-ui"><section class="auto-nav" style="position:relative;width:max-content"><div class="nav-compass" tabindex="0" role="group"><div class="cockpit-v4-map"><div class="leaflet-top leaflet-left"><button class="leaflet-control-zoom">±</button></div><button class="tabloh-map-compass leaflet-control">N</button><button class="cockpit-v4-map-control cockpit-v4-map-recenter">◎</button><i class="vehicle-marker" style="position:absolute;top:50%;left:50%;width:22px;height:22px;transform:translate(-50%,-50%)">GPS</i></div></div><div class="navigation-tools"><button>Map</button><button>Search</button><button>Settings</button><button>Eye</button></div></section><script src="/${script}"></script></body></html>`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try {
  for(const [width,height,lang] of [[873,403,'ar'],[640,240,'ar'],[1024,500,'en'],[390,844,'ar']]){
   const page=await browser.newPage({viewport:{width,height}});
   await page.route('**/*',r=>{
    const path=new URL(r.request().url()).pathname.slice(1);
    if(!path)return r.fulfill({body:html(lang),contentType:'text/html; charset=utf-8'});
    return r.fulfill({body:fs.readFileSync(path),contentType:path.endsWith('.css')?'text/css':'application/javascript; charset=utf-8'});
   });
   await page.goto('https://test.invalid/');
   await page.evaluate(()=>{
    window.endEvents=0;document.addEventListener('tabloh-end-map-guidance',()=>window.endEvents++);window.mapOpens=0;document.querySelector('.nav-compass').addEventListener('click',()=>window.mapOpens++);
    window.report=(turnKey,distanceLabel='21.2 km',phase='guidance')=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase,turnKey,distanceLabel,turnDirection:'straight',instruction:document.documentElement.lang==='ar'?'كمّل على طول على الطريق الرئيسي':'Continue on a long main road',tripLabel:'174.6 km · 129 min · 12:02'}}));
   });
   await page.evaluate(()=>report('route1:3'));
   const strip=page.locator('.drive-next-turn'),dismiss=strip.locator('button');
   await strip.waitFor();
   const layout=await strip.evaluate(el=>{
    const box=e=>e.getBoundingClientRect();
    const cue=box(el),map=box(el.closest('.nav-compass')),surface=box(el.closest('.nav-compass').querySelector('.cockpit-v4-map'));
    const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    const controls=[...el.closest('.auto-nav').querySelectorAll('.leaflet-control-zoom,.tabloh-map-compass,.cockpit-v4-map-recenter,.navigation-tools button,.vehicle-marker')];
    return {fits:cue.left>=map.left&&cue.right<=map.right&&cue.bottom<=map.bottom&&cue.top>=map.top,
     separate:surface.bottom<=cue.top+.5,overlap:controls.some(control=>overlap(cue,box(control))),alpha:getComputedStyle(el).backgroundColor,hit:box(el.querySelector('button')).width};
   });
   assert.equal(layout.fits,true);assert.equal(layout.overlap,false);assert.equal(layout.separate,true);assert.equal(layout.alpha,'rgb(8, 23, 35)');assert.equal(layout.hit,44);
   const end=page.getByRole('button',{name:lang==='ar'?'إنهاء الرحلة':'End trip'});assert.equal(await end.count(),1);
   assert.equal(await end.evaluate(e=>e.parentElement.matches('.navigation-tools')),true);
   assert.equal((await end.boundingBox()).height,44);
   await end.click();assert.equal(await page.evaluate(()=>endEvents),1);
   await dismiss.click();
   assert.equal(await page.evaluate(()=>mapOpens),0);
   await page.evaluate(()=>report('route1:3','20 km'));
   await page.evaluate(()=>report(null,'','waiting'));
   await page.evaluate(()=>report('route1:3','19 km'));
   assert.equal(await strip.count(),0,'same maneuver stays hidden even through temporary GPS loss');
   await page.evaluate(()=>report('route1:4','18 km'));
   await strip.waitFor();
   await dismiss.click();await page.evaluate(()=>report('route2:4','17 km'));await strip.waitFor();
   await page.close();
   console.log('PASS',width,height,lang);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
