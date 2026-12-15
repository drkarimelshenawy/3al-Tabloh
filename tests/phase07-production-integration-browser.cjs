'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
 fs.readFile(file,(err,data)=>{if(!err&&file.endsWith('/cockpit/index.html'))data=data.toString().replace('</head>','<link rel="stylesheet" href="cockpit-v4.css"><script src="cockpit-v4.js" defer></script></head>');res.writeHead(err?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(err?null:data)});
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 const measurements=[],themes=['signature','luxury','motorsport','future','minimal','retro'];
 try{
 browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 for(const [surface,width,height] of [['drive',1280,720],['drive',390,844],['autohome',1280,720],['autohome',390,844]]){
  const page=await browser.newPage({viewport:{width,height},colorScheme:'dark'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.addInitScript(()=>{localStorage.setItem('3at-lang','en');localStorage.setItem('3al-tabloh:cockpit:guide:v1:drive','done');localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}}});
  await page.goto(origin+'/design-studio/index.html?surface='+surface);await page.locator('#field-theme').waitFor();
  assert.equal(await page.locator('#field-surface').inputValue(),surface);
  for(const [theme,display] of [...themes.map(theme=>[theme,'dark-blue']),['luxury','light'],['minimal','amoled']]){
   await page.selectOption('#field-theme',theme);
   await page.selectOption('#field-display',display);
   const layout=surface==='drive'?(theme==='future'?'digital':'navigation'):'smart';
   await page.selectOption('#field-layout',layout);
   if(surface==='drive'&&theme==='future'){await page.selectOption('#field-rpmFace','digital');await page.selectOption('#field-technicalFace','segment')}
   if(surface==='autohome'){await page.selectOption('#field-clock',theme==='future'?'dual':'digital');await page.selectOption('#field-seconds',theme==='future'?'true':'false');await page.selectOption('#field-digits','western');await page.selectOption('#field-standby',theme==='signature'?'weather':theme==='luxury'?'prayer':theme==='retro'?'media':'digital')}
   await page.locator('#surface-save').click();
   await page.goto(origin+'/cockpit/index.html?mode='+surface,{waitUntil:'domcontentloaded'});
   await page.locator('body[data-runtime="'+surface+'"] .auto-stage').waitFor();
   const host=page.locator('#cockpit-settings-'+surface+'-theme');
   const panel=page.locator('#driveLauncherPanel');
   const show=async()=>{if(!await panel.evaluate(x=>x.open))await page.locator(surface==='drive'?'.auto-dock [data-auto-action=settings]':'.precision-sidebar [data-auto-action=settings]').click();if(!await host.locator('[data-p7-controls]').isVisible())await panel.locator('[data-settings-section=theme]').click();await host.locator('[data-p7-controls]').waitFor()};
   await show();const start=performance.now();
   await host.getByRole('button',{name:'Apply saved design',exact:true}).click();
   await page.waitForFunction(({theme,surface})=>document.body.dataset.p7Theme===theme&&document.body.dataset.p7Surface===surface,{theme,surface});
   const paint=await page.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {heap:performance.memory?.usedJSHeapSize??null,art:document.body.style.getPropertyValue('--p7-gauge-art')}});
   measurements.push({surface,theme,display,width,height,applyMs:Math.round(performance.now()-start),heapBytes:paint.heap});
   assert.equal(await page.locator('body').getAttribute(surface==='drive'?'data-pro-profile':'data-pro-home-layout'),layout);
   if(surface==='drive'&&theme==='motorsport'){assert.equal(await page.locator('body').getAttribute('data-cockpit-gauge'),'sport-bar');assert.equal(await page.locator('body').getAttribute('data-p7-face'),'linear')}
   if(surface==='drive'&&['luxury','retro'].includes(theme))assert.equal(await page.locator('body').getAttribute('data-p7-face'),theme+'-analog');
   await panel.locator('.runtime-close').click();await panel.waitFor({state:'hidden'});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+surface+' '+theme);
   assert.equal(await page.locator('#media-center').count(),1);
   if(surface==='drive'&&theme==='future'){
    const aux=page.locator('.cyber-instruments[data-pro-instruments=yes]');await aux.waitFor();
    // Synthetic readings exercise the existing local event interface; this is not hardware evidence.
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-obd-readings',{detail:{connected:true,rows:[{pid:'0C',timestamp:Date.now(),reading:{value:2350,unit:'rpm'}},{pid:'05',timestamp:Date.now(),reading:{value:91,unit:'°C'}},{pid:'2F',timestamp:Date.now(),reading:{value:0,unit:'%'}}]}})));
    const rpm=aux.locator('[data-pid="0C"]'),fuel=aux.locator('[data-pid="2F"]');
    const extra=page.locator('.p7-obd-extended');
    assert.equal(await extra.locator('[data-pid="tyre"] .cyber-gauge-value').textContent(),'—');
    await page.evaluate(()=>{const at=Date.now(),rows=[['42',13.8,'V'],['04',37,'%'],['0B',48,'kPa'],['0D',50,'km/h'],['5E',3.7,'L/h']].map(([pid,value,unit])=>({pid,timestamp:at,reading:{pid,value,unit,source:'obd-mode01-response'}}));window.dispatchEvent(new CustomEvent('tabloh-obd-readings',{detail:{connected:true,rows:[{pid:'0C',timestamp:at,reading:{value:2350,unit:'rpm'}},{pid:'2F',timestamp:at,reading:{value:0,unit:'%'}},...rows]}}))});
    assert.equal(await extra.locator('[data-pid="42"] .cyber-gauge-value').textContent(),'13.8 V');
    assert.equal(await extra.locator('[data-pid="04"] .cyber-gauge-value').textContent(),'37 %');
    assert.equal(await extra.locator('[data-pid="0B"] .cyber-gauge-value').textContent(),'48 kPa');
    assert.equal(await extra.locator('[data-pid="efficiency"] .cyber-gauge-value').textContent(),'7.4 L/100 km');
    assert.equal(await rpm.getAttribute('data-face'),'numeric');assert.equal(await rpm.getAttribute('data-scaled'),'no');assert.match(await rpm.locator('.cyber-gauge-value').textContent(),/2,?350 rpm/);
    assert.equal(await fuel.getAttribute('data-face'),'segment');assert.equal(await fuel.getAttribute('data-fresh'),'yes');assert.equal(await fuel.locator('.cyber-gauge-value').textContent(),'0 %');
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-obd-readings',{detail:{connected:false,rows:[]}})));
    assert.equal(await fuel.locator('.cyber-gauge-value').textContent(),'—');
    assert.equal(await extra.locator('[data-pid="efficiency"] .cyber-gauge-value').textContent(),'—');
   }
   if(surface==='autohome'&&display==='dark-blue'&&['signature','luxury','retro'].includes(theme)){
    await page.locator('.standby-open').click();const saver=page.locator('.tabloh-standby[open]');await saver.waitFor();const context=saver.locator('.standby-context');await context.waitFor();assert.equal(await context.locator('.standby-context-title').textContent(),{signature:'Today’s weather',luxury:'Next prayer',retro:'Media'}[theme]);assert.equal(await context.locator('.standby-context-value').textContent(),{signature:'Weather unavailable',luxury:'Choose a prayer location first',retro:'No active media'}[theme]);await saver.evaluate(x=>x.close());await saver.waitFor({state:'hidden'});
   }
   if(surface==='autohome'&&theme==='future'){
    const utc=page.locator('.pro-home-secondary-clock');await utc.waitFor();assert.match(await utc.textContent(),/^UTC /);
    const check=await page.evaluate(()=>{const now=new Date(),text=document.querySelector('.pro-home-secondary-clock').textContent;return [text,new Intl.DateTimeFormat('en-u-nu-latn',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,timeZone:'UTC'}).format(now)]});assert.equal(check[0].slice(4,9),check[1].slice(0,5));
    await page.locator('.standby-open').click();const saver=page.locator('.tabloh-standby[open]');await saver.waitFor();assert.equal(await saver.getAttribute('data-theme'),'mono');assert.equal(await saver.getAttribute('data-pro-seconds'),'');assert.match(await saver.locator('.standby-time').textContent(),/\d{2}:\d{2}:\d{2}/);await saver.evaluate(x=>x.close());await saver.waitFor({state:'hidden'});
   }
   if(surface==='drive'&&layout==='navigation'){
    const geometry=await page.evaluate(()=>{const a=[...document.querySelectorAll('.precision-media-metadata :is(#autoTrack,.drive-media-state,#autoPlayback)')].filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&!n.hidden).map(n=>({id:n.id||n.className,top:n.getBoundingClientRect().top,bottom:n.getBoundingClientRect().bottom}));return a});
    for(let i=1;i<geometry.length;i++)assert.ok(geometry[i-1].bottom<=geometry[i].top+1,'live media text rows overlap '+JSON.stringify(geometry));
   }
   if(surface==='autohome'&&width===390){
    const slots=await page.evaluate(()=>{const a=document.querySelector('.auto-stage > .auto-nav.autohome-slot-custom'),b=document.querySelector('.auto-stage > .auto-vehicle');if(!a||!b)return null;const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return {aw:x.width,bw:y.width,overlap:Math.min(x.right,y.right)-Math.max(x.left,y.left)}});
    if(slots){assert.ok(slots.aw>=100&&slots.bw>=100,'collapsed smart card '+JSON.stringify(slots));assert.ok(slots.overlap<=1,'overlapping smart cards '+JSON.stringify(slots))}
    const shortcuts=await page.evaluate(()=>{const a=document.querySelector('.ah-reference-shortcuts'),b=document.querySelector('.pro-home-open-map');if(!a?.getClientRects().length||!b?.getClientRects().length)return null;const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return Math.min(x.right,y.right)-Math.max(x.left,y.left)});if(shortcuts!==null)assert.ok(shortcuts<=1,'map button overlaps shortcuts');
   }
   const tokens=await page.evaluate(()=>{const body=document.body,media=document.getElementById('media-center'),t=getComputedStyle(body),m=getComputedStyle(media);return {mode:body.dataset.p7Mode,accent:t.getPropertyValue('--p7-accent').trim(),mediaAccent:m.getPropertyValue('--cm-accent').trim(),bg:t.getPropertyValue('--p7-bg').trim(),art:body.style.getPropertyValue('--p7-gauge-art')}});
   assert.equal(tokens.mode,display);assert.equal(tokens.mediaAccent,tokens.accent);
   if(display==='amoled'){assert.equal(tokens.bg,'#000000');assert.equal(tokens.art,'none')}
   if(display==='light')assert.equal(tokens.art,'none');
   if(process.env.TABLOH_VISUAL_LOG==='1'&&width===390&&display==='dark-blue'&&['signature','luxury','future'].includes(theme)){
    // Only synthetic fixtures, small JPEGs in existing restricted CI logs, no artifact storage required.
    const jpeg=await page.screenshot({type:'jpeg',quality:38,animations:'disabled',scale:'css'}),encoded=jpeg.toString('base64');
    const id=surface+'-'+theme;const total=Math.ceil(encoded.length/2400);for(let k=0;k<total;k++)console.log('P7_VISUAL '+id+' '+(k+1)+'/'+total+' '+encoded.slice(k*2400,(k+1)*2400));
   }
   if(process.env.TABLOH_SCREENSHOTS){fs.mkdirSync(process.env.TABLOH_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TABLOH_SCREENSHOTS,'live-'+surface+'-'+theme+'-'+display+'-'+width+'x'+height+'.png'),animations:'disabled'})}
   await show();await host.getByRole('button',{name:'Return to previous appearance',exact:true}).click();
   await page.waitForFunction(()=>!document.body.dataset.p7Theme);
   await page.goto(origin+'/design-studio/index.html?surface='+surface);await page.locator('#field-theme').waitFor();
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 // Simulate only native layout marker in Chromium; actual Android remains independently tested.
 const compact=await browser.newPage({viewport:{width:320,height:568},colorScheme:'dark'});
 const compactErrors=[];compact.on('pageerror',e=>compactErrors.push(e.message));await compact.addInitScript(()=>{window.TablohNativeApp=true});
 await compact.goto(origin+'/design-studio/index.html?surface=drive');await compact.locator('#field-theme').waitFor();
 const cards=compact.locator('#design-grid .design-card');assert.equal(await cards.count(),12);
 await compact.locator('#theme-archive').check();assert.equal(await cards.count(),42);
 await compact.locator('#theme-archive').uncheck();assert.equal(await cards.count(),12);
 await compact.locator('#studio-nav [data-control="gauge"]').click();assert.equal(await cards.count(),11);
 const last=cards.last();await last.scrollIntoViewIfNeeded();await last.locator('.design-art[data-art-ready=yes]').waitFor();
 assert.ok(await last.locator('svg').count()>0);await last.click();assert.equal(await last.getAttribute('aria-pressed'),'true');
 await compact.locator('#studio-nav [data-control="clock"]').click();
 const clock=cards.last();await clock.scrollIntoViewIfNeeded();await clock.locator('.design-art[data-art-ready=yes]').waitFor();
 assert.deepEqual(compactErrors,[]);await compact.close();console.log('PASS compact native gallery deferred art and category switching');
 console.log('Phase 07 production appearance: '+measurements.length+' live-surface cases');console.log(JSON.stringify(measurements));
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
