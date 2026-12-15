'use strict';
const {createHash}=require('node:crypto');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const stageWeather=page=>page.locator('.auto-stage > [data-reference-card=weather]');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const core=require('../design-studio/core.js');
  const featured=core.featured,originals=featured.slice(8);
  assert.equal(new Set(featured).size,12);
  assert.equal(Object.keys(core.themes).filter(k=>k.startsWith('cm-')).length,32);
  const page=await browser.newPage({viewport:{width:1096,height:760},serviceWorkers:'block'});
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const perfEnabled=process.env.TABLOH_PHASE2_PERF==='1', measurements=[];
  const cdp=perfEnabled?await page.context().newCDPSession(page):null;
  if(cdp)await cdp.send('Performance.enable');
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
  async function measureFrames(surface){
   const before=await metrics();
   const frame=await page.evaluate(surface=>new Promise(resolve=>{
    const samples=[];let last=null,raf=0,finished=false,updates=0;
    const finish=timedOut=>{
     if(finished)return;finished=true;cancelAnimationFrame(raf);clearTimeout(timer);
     const sorted=samples.slice().sort((a,b)=>a-b);
     resolve({frames:samples.length,p95FrameMs:sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:null,maxFrameMs:sorted.length?Math.max(...sorted):null,updates,timedOut});
    };
    const timer=setTimeout(()=>finish(true),2000);
    function tick(now){
     if(last!==null)samples.push(now-last);last=now;
     if(surface==='drive'&&samples.length%12===0){window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:60+updates++}}));}
     if(samples.length>=32)finish(false);else raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
   }),surface);
   const after=await metrics();
   return {...frame,heapBeforeBytes:before.JSHeapUsedSize,heapAfterBytes:after.JSHeapUsedSize,nodesBefore:before.Nodes,nodesAfter:after.Nodes};
  }
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.goto(origin+'/design-studio/index.html');
  await page.waitForSelector('#design-grid .design-card',{state:'attached'});
  const count=()=>page.locator('#design-grid .design-card').count();
  assert.equal(await count(),12);
  await page.locator('#theme-archive').evaluate(x=>x.click());
  assert.equal(await count(),Object.keys(core.themes).length);
  await page.locator('#theme-archive').evaluate(x=>x.click());
  assert.equal(await count(),12);
  for(const theme of featured){
   await page.locator('[data-control="theme:'+theme+'"]').evaluate(x=>x.click());
   assert.equal(await page.locator('#preview').getAttribute('data-theme'),theme)
  }
  await page.selectOption('#field-surface','autohome');
  await page.locator('#series-look').evaluate(x=>x.click());
  assert.equal(await page.inputValue('#field-layout'),'carmate');
  assert.equal(await page.inputValue('#field-clock'),'luxury');
  await page.selectOption('#field-surface','drive');
  await page.locator('#series-look').evaluate(x=>x.click());
  for(const theme of originals){
   await page.locator('[data-control="theme:'+theme+'"]').evaluate(x=>x.click());
   await page.waitForSelector('#gauge .deck-face[data-design="'+theme+'"]',{state:'attached'});
   assert.equal(await page.locator('#gauge .deck-digits').textContent(),'82')
  }
  console.log('PASS featured library, archive and shared dial previews');
  const approved=require('../cockpit/approved-speedometers.js').ids;
  const named=[...approved,...originals];
  for(const id of named){
   await page.selectOption('#field-gauge',id);
   const selector=approved.includes(id)?'#gauge .approved-speedometer-preview[data-face="'+id+'"]':'#gauge .deck-face[data-design="'+id+'"]';
   await page.waitForSelector(selector,{state:'visible'});
   assert.equal(await page.inputValue('#field-gauge'),id);
   await page.selectOption('#field-theme','signature');
   assert.equal(await page.inputValue('#field-gauge'),id,'theme change must retain explicit face');
  }
  await page.selectOption('#field-gauge','theme');
  for(const [i,id] of named.entries()){
   const theme=i%2?'titanium':'signature',layout=i%2?'hybrid':'digital';
   await page.evaluate(({id,theme,layout})=>{
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:drive','done');
    const profile={version:1,surface:'drive',theme,display:'dark-blue',layout,gauge:id};
    localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{drive:profile}}));
   },{id,theme,layout});
   await page.goto(origin+'/cockpit/index.html?mode=drive');
   await page.waitForSelector('body[data-cockpit-gauge="'+id+'"][data-p7-theme="'+theme+'"]');
   const original=approved.includes(id),selector=original?'.approved-speedometer-live[data-face="'+id+'"]':'.signature-speedometer-face[data-design="'+id+'"]';
   await page.waitForSelector(selector,{state:'visible'});
   await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'gps',kmh:53}})));
   const face=page.locator(selector);
   if(original)assert.equal(await face.getAttribute('data-available'),'true');
   else assert.equal(await face.locator('.deck-digits').textContent(),'53');
   await page.evaluate(()=>window.dispatchEvent(new Event('tabloh-active-vehicle')));
   if(original)assert.equal(await face.getAttribute('data-available'),'false');
   else assert.equal(await face.locator('.deck-digits').textContent(),'—');
  }
  console.log('PASS independent legacy and signature speedometer previews and live rendering');

  for(const surface of ['autohome','drive'])for(const theme of originals)for(const display of ['light','dark-blue'])for(const [width,height] of [[810,398],[541,902]]){
   await page.setViewportSize({width,height});
   await page.evaluate(({theme,surface,display})=>{
    localStorage.setItem('3at-lang','ar');
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+surface,'done');
    const profile={version:1,surface,theme,display,clock:({titanium:'analog','neon-pulse':'sport',crystal:'dual','egyptian-gt':'luxury'})[theme],gauge:'theme',layout:surface==='drive'?'hybrid':'carmate',background:'none',date:true};
    localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{[surface]:profile}}))
   },{theme,surface,display});
   const loadStarted=Date.now();
   await page.goto(origin+'/cockpit/index.html?mode='+surface);
   await page.waitForSelector('body[data-p7-theme="'+theme+'"][data-p7-mode="'+display+'"]');
   let readyMs;
   if(surface==='autohome'){
    await page.waitForSelector('.auto-stage[data-cm-grid]');readyMs=Date.now()-loadStarted;
    const rects=await page.locator('.auto-stage > :is(.precision-home-clock,.auto-vehicle,.auto-media,[data-reference-card=weather],[data-reference-card=prayer],.pro-home-open-map,.ah-reference-shortcuts)').evaluateAll(els=>els.filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect().toJSON()));
    assert.equal(rects.length,7);
    await page.waitForSelector('.auto-vehicle select[data-active-vehicle]:disabled:empty',{state:'attached'});
    assert.equal(await page.locator('.auto-vehicle [data-vehicle-notice]').count(),0);
    const prayer=page.locator('[data-reference-card=prayer]');
    const prompt=await prayer.locator('.prayer-empty').boundingBox(),card=await prayer.boundingBox();
    assert.ok(prompt&&prompt.y>=card.y-1&&prompt.y+prompt.height<=card.y+card.height+1,'prayer prompt clipped '+theme);
    for(const [i,a] of rects.entries())for(const b of rects.slice(i+1))assert.ok(Math.min(a.right,b.right)-Math.max(a.x,b.x)<2||Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)<2,theme)
   }
   if(surface==='drive'){
    await page.waitForSelector('.deck-face');readyMs=Date.now()-loadStarted;
    const emit=(type,detail)=>page.evaluate(([type,detail])=>window.dispatchEvent(new CustomEvent(type,{detail})),[type,detail]);
    const deck=page.locator('.auto-stage[data-deck]');
    for(const [panel,selector] of Object.entries({trip:'.auto-vehicle',obd:'.pro-drive-obd',media:'.auto-media'})){
     await deck.locator('[data-panel="'+panel+'"]').click({timeout:2000});
     assert.equal(await deck.getAttribute('data-deck'),panel);
     assert.ok(await deck.locator(selector).isVisible(),panel);
     assert.ok(await deck.locator('.deck-face').isVisible())
    }
    await emit('tabloh-drive-navigation-summary',{phase:'guidance',instruction:'اتجه يمينًا',turnDirection:'right',distanceLabel:'300 m'});
    assert.equal(await deck.getAttribute('data-deck'),'navigation');
    assert.ok(await deck.locator('[data-panel="media"]').isDisabled());
    await deck.locator('.drive-next-turn').waitFor({state:'visible',timeout:2500});
    assert.equal(await deck.locator('.pro-drive-instruction').isVisible(),false);
    const cue=await deck.locator('.drive-next-turn').boundingBox();
    const map=await deck.locator('.auto-nav').boundingBox();
    assert.ok(cue.y>map.y+44&&cue.y+cue.height<=map.y+map.height+1);
    if(process.env.TABLOH_CAPTURES&&theme==='egyptian-gt'&&display==='dark-blue')
     await page.screenshot({path:path.join(process.env.TABLOH_CAPTURES,'guidance-'+width+'.png')});
    await emit('tabloh-drive-navigation-summary',{phase:'idle'});
    assert.ok(await deck.locator('[data-panel="media"]').isEnabled());
    await emit('tabloh-speed',null);
    assert.equal(await deck.locator('.deck-digits').textContent(),'—');
    await emit('tabloh-speed-reading',{source:'obd',kmh:53,timestamp:Date.now()});
    assert.equal(await deck.locator('.deck-face').getAttribute('data-reading'),'obd53');
    await emit('tabloh-speed-reading',{source:'obd',kmh:53,timestamp:Date.now()-6000});
    assert.equal(await deck.locator('.deck-digits').textContent(),'—');
    await emit('tabloh-speed-reading',{source:'gps',timestamp:Date.now(),kmh:87});
    await page.waitForSelector('.deck-face[data-reading="gps87"]',{timeout:2000});
    assert.equal(await deck.locator('.deck-digits').textContent(),'87');
    const box=await page.locator('.hero-tile .dial').boundingBox();
    assert.ok(box&&Math.min(box.width,box.height)>=64,JSON.stringify({theme,width,box}))
   }
   if(process.env.TABLOH_CAPTURES)await page.screenshot({path:path.join(process.env.TABLOH_CAPTURES,[surface,theme,display,width].join('-')+'.png'),animations:'disabled'});
   if(perfEnabled){const entry={surface,theme,display,width,height,readyMs,...await measureFrames(surface)};measurements.push(entry);console.log('PERF',JSON.stringify(entry))}
   console.log('PASS',surface,theme,display,width)
  }
  if(perfEnabled&&process.env.TABLOH_CAPTURES)await fs.writeFile(path.join(process.env.TABLOH_CAPTURES,'performance.json'),JSON.stringify(measurements,null,2));
  if(perfEnabled){
   assert.equal(measurements.length,32);
   assert.ok(measurements.every(x=>!x.timedOut&&x.frames===32&&x.p95FrameMs>0),'incomplete frame samples')
  }
  const key='3al-tabloh:pro-layout:v1';
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({selected:'hybrid',profiles:{hybrid:{cards:{media:false}}}})),key);
  await page.reload();
  await page.waitForSelector('body[data-pro-layout=hybrid]');
  assert.equal(await page.locator('.deck-switch').count(),0);
  assert.equal(await page.evaluate(()=>window.TablohCockpitLayout.getState().cards.media),false);
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({selected:'hybrid',profiles:{hybrid:window.TablohCockpitLayout.preset('hybrid')}})),key);
  await page.reload();
  await page.waitForSelector('.deck-switch',{timeout:4000});
  console.log('PASS custom layout preservation and preset restoration');
  // Isolated browser context. No user database is mounted here.
  await page.evaluate(async()=>{
   const api=window.TablohActiveVehicle;
   // Simulate a blocked read separately from first launch.
   window.TablohActiveVehicle={...api,open:async()=>{throw Error('storage-blocked')}};
   dispatchEvent(new Event('tabloh-active-vehicle'));
   await new Promise(r=>setTimeout(r,0));
   window.TablohActiveVehicle=api;
  });
  await page.waitForSelector('.auto-vehicle [data-vehicle-notice]',{state:'attached'});
  await page.evaluate(async()=>{
   await new Promise((resolve,reject)=>{
    const req=indexedDB.open('3alTablohDB',1);
    req.onupgradeneeded=()=>{
     const db=req.result;
     db.createObjectStore('settings');
     db.createObjectStore('vehicles',{keyPath:'id'}).add({id:'qa',make:'QA',model:'Fixture',status:'active'})
    };
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{req.result.close();resolve()}
   });
   dispatchEvent(new Event('tabloh-active-vehicle'))
  });
  await page.waitForSelector('.auto-vehicle [data-vehicle-id="qa"]',{state:'attached'});
  assert.equal(await page.locator('.auto-vehicle [data-vehicle-notice]').count(),0);
  console.log('PASS first launch, blocked Garage and vehicle recovery');
  assert.deepEqual(errors,[])
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
