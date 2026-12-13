/* Source/DOM integration test with simulated service outputs; no device calls. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const base=path.resolve(__dirname,'..');
const fixture=`<!doctype html><html><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;color:#edfbff;background:#102030;font:15px system-ui}.auto-stage{width:100%;box-sizing:border-box}.auto-nav,.auto-surface{background:#183747;border:1px solid #7394a8;border-radius:12px}.auto-nav{display:grid;place-items:center}.owner-map{font-size:24px}#media-center,#gpsPanel,#legacy-owner{display:none}.precision-trip{padding:5px}</style>
<link rel="stylesheet" href="/cockpit/pro-layout.css"><link rel="stylesheet" href="/cockpit/on-the-road.css">
<script defer src="/cockpit/pro-layout.js"></script><script defer src="/cockpit/pro-drive-optional.js"></script><script defer src="/cockpit/smart-obd-alerts.js"></script><script defer src="/cockpit/on-the-road.js"></script><script defer src="/cockpit/speed-source.js"></script><script defer src="/cockpit/media-center.js"></script>
<body class=precision-ui data-runtime=drive data-driving-safety=off><main class=auto-stage>
<article class=auto-nav><strong class=owner-map>Existing route</strong></article><article class=auto-cluster><div class=dial><div class=dial-inner><b>—</b></div></div></article><article class=auto-media></article>
<div class=precision-trip>Existing trip controls</div></main><section id=gpsPanel></section><section id=media-center></section><audio id=mediaPlayer preload=none></audio>
`;
const server=http.createServer(async(req,res)=>{
 if(req.url==='/'){res.writeHead(200,{'content-type':'text/html'}).end(fixture);return}
 const clean=new URL(req.url,'http://localhost').pathname;
 if(!/^\/cockpit\/[a-z-]+\.(js|css)$/.test(clean)){res.writeHead(404).end();return;}
 try{const bytes=await fs.readFile(path.join(base,clean));res.writeHead(200,{'content-type':clean.endsWith('.js')?'text/javascript':'text/css'}).end(bytes);}
 catch{res.writeHead(404).end()}
});
(async()=>{
 const mod=process.env.TABLOH_CHROMIUM_MODULE;
 const packed=mod?(await import(mod)).default:null;
 const browser=await chromium.launch({executablePath:packed?await packed.executablePath():process.env.TABLOH_CHROMIUM_EXECUTABLE,args:packed?.args,headless:true});
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port+'/';
  let checks=0;
  for(const [width,height] of [[1280,720],[390,844],[320,740]])for(const language of ['ar','en']){
   const p=await browser.newPage({viewport:{width,height}}), errors=[];
   p.setDefaultTimeout(6000);
   p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript((language)=>{
    window.fixtureCounts={prayer:0,weather:0,disposed:0,media:0};window.testTrack=null;
    window.TablohNativeLocal={read:()=>window.testTrack,available:()=>false,command:async()=>{fixtureCounts.media++}};
    window.TablohAutoHomeCards={
     prayer(card,options){if(!options?.locationOnly)throw Error('expected read-only prayer owner');fixtureCounts.prayer++;card.innerHTML='<button class="prayer-summary"><strong>Isha</strong><time>7:04 PM</time></button>';return()=>{fixtureCounts.disposed++}},
     weather(card){fixtureCounts.weather++;card.innerHTML='<div class="ah-weather-main"><strong class="ah-weather-now">22°</strong><strong class="ah-weather-city">Cairo</strong></div><div class="ah-weather-stamp">Updated 06:30</div>';return()=>{fixtureCounts.disposed++}}
    };
    document.addEventListener('DOMContentLoaded',()=>{document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr'},{once:true});
   },language);
   await p.goto(url);
   await p.evaluate(()=>document.dispatchEvent(new Event('tabloh-cockpit-ready')));
   assert.equal(await p.locator('.on-road-rail').count(),0);
   assert.equal(await p.evaluate(()=>window.TablohCockpitLayout.update({layout:'on-the-road'})),true);
   const nav=p.locator('.auto-nav'), card=p.locator('.on-road-card'), rail=p.locator('.on-road-rail');
   const original=await nav.evaluate(n=>{window._map=n;return n.innerHTML});
   assert.equal(await p.locator('body').getAttribute('data-pro-map-visible'),'true');
   assert.equal(await p.locator('.precision-trip').isVisible(),true);
   assert.equal(await p.locator('.auto-cluster').isVisible(),false);
   const geo=await nav.evaluate(n=>{const m=n.getBoundingClientRect(), c=document.querySelector('.on-road-card').getBoundingClientRect();return {h:m.height,w:m.width,c:c.width,below:c.top>=m.bottom};});
   if(height>width){assert.ok(geo.h>=height*.69);assert.ok(geo.below);}else assert.ok(geo.w>geo.c*1.65);
   await p.evaluate(()=>{window.testTrack={loaded:true,title:'USB Track',playing:true};window.dispatchEvent(new Event('tabloh-native-local-media'));});
   await p.waitForFunction(()=>document.querySelector('.on-road-value')?.textContent==='USB Track');
   await card.getByRole('button').click();
   assert.equal(await p.evaluate(()=>fixtureCounts.media),1);
   for(const key of ['radio','prayer','weather','speed','health','music']){
    await rail.locator('[data-road-key='+key+']').click();
    assert.equal(await card.getAttribute('data-road-card'),key);
    assert.equal(await rail.locator('button[aria-pressed=true]').count(),1);
    assert.equal(await nav.evaluate((n,html)=>window._map===n&&n.innerHTML===html,original),true);
    if(key==='radio')assert.equal(await card.getByRole('button').isVisible(),false);
    if(key==='prayer'){
     assert.match(await card.innerText(),/Isha/);
     await p.evaluate(()=>{document.querySelector('[data-road-owner=prayer] .prayer-summary strong').textContent='Fajr';});
     await card.getByText('Fajr',{exact:true}).waitFor();
    }
    if(key==='weather'){
     assert.match(await card.innerText(),/22°/);
     await p.evaluate(()=>{document.querySelector('[data-road-owner=weather] .ah-weather-now').textContent='24°';});
     await card.getByText('24°',{exact:true}).waitFor();
    }
    checks++;
   }
   assert.deepEqual(await p.evaluate(()=>[fixtureCounts.prayer,fixtureCounts.weather,fixtureCounts.disposed]),[1,1,2]);
   await p.evaluate(()=>{
    window.testTrack=null;
    const a=document.getElementById('mediaPlayer');a.dataset.kind='radio';a.dataset.name='Configured Internet Station';a.setAttribute('src','data:audio/wav;base64,');
    window.dispatchEvent(new Event('tabloh-radio-source'));
   });
   await rail.locator('[data-road-key=radio]').click();assert.match(await card.innerText(),/Configured Internet Station/);
   await rail.locator('[data-road-key=speed]').click();
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:64}})));
   assert.match(await card.innerText(),/GPS/);
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:null})));
   assert.doesNotMatch(await card.innerText(),/GPS/);
   await p.evaluate(()=>{document.body.dataset.drivingSafety='active';window.dispatchEvent(new CustomEvent('tabloh-obd-capabilities',{detail:{connected:true,vehicleId:'fixture-a'}}));});
   await rail.locator('[data-road-key=health]').click();assert.match(await card.innerText(),/OBD/);
   assert.equal(await card.getByRole('button').isVisible(),false);
   // Update via the real OBD alert owner with no speed or media event to refresh the card.
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-obd-scan-complete',{detail:{vehicleId:'fixture-a',mil:true,storedDtc:[],storedPartial:false}})));
   const mil=language==='ar'?'لمبة الأعطال مضاءة · راجع الفحص لما تقف':'Check-engine light · review when parked';
   await card.getByText(mil,{exact:true}).waitFor();
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-active-vehicle',{detail:{vehicleId:'fixture-a'}})));
   await card.getByText(mil,{exact:true}).waitFor();
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-active-vehicle',{detail:{vehicleId:'fixture-b'}})));
   await card.getByText(language==='ar'?'حالة OBD مش معروفة':'OBD status unknown',{exact:true}).waitFor();
   assert.equal(await p.locator('.smart-obd-drive-notice').isHidden(),true);
   assert.equal(await p.evaluate(()=>window.TablohCockpitLayout.update({layout:'navigation'})),false);
   await p.evaluate(()=>{document.body.dataset.drivingSafety='off';window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:0}}));});
   assert.equal(await p.evaluate(()=>window.TablohCockpitLayout.update({layout:'navigation'})),true);
   assert.equal(await rail.isVisible(),false);assert.equal(await nav.isVisible(),true);
   assert.deepEqual(errors,[]);
   console.log(width+'x'+height+' '+language+': map '+Math.round(geo.h)+' px; source switching, async owner updates, vehicle-switch clearing, map identity, safety and rollback');
   await p.close();
  }
  console.log(checks+' companion swaps verified');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
