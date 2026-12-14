'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(bytes)}
 catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for (const theme of ['signature','luxury','motorsport','future','minimal','retro']) for(const [w,h,lang] of [[390,844,'ar'],[1152,634,'en'],...(['signature','luxury','retro','future','motorsport','minimal'].includes(theme)?[[320,690,'ar'],[740,360,'en']]:[])]){
   const page=await browser.newPage({viewport:{width:w,height:h},serviceWorkers:'block',reducedMotion:'reduce'});
   await page.route('**/*', r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:drive','done');
    const profile={version:1,surface:'drive',theme,display:'dark-blue',layout:'digital'};
    localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{drive:profile}}));
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}};
   },{lang,theme});
   await page.goto(origin+'/cockpit/index.html?mode=drive');
   const rpm=page.locator('.pro-signature-rpm'),dash=rpm.locator('strong'),dial=page.locator('.auto-cluster .dial');
   await rpm.waitFor();
   assert.equal(await rpm.getAttribute('data-reference-face'),theme);
   const {clip,bg,transform}=await rpm.evaluate(n=>{const c=getComputedStyle(n);return {clip:c.clipPath,bg:c.backgroundImage,transform:c.transform}});
   if(theme==='future'){
    const face=dial.locator('.approved-speedometer-live[data-face=pro-digital]');
    assert.ok(await face.isVisible(),'Future retains its live speed renderer');
    const shape=await face.locator('.approved-speedometer-frame').evaluate(el=>({
     clip:getComputedStyle(el,'::before').clipPath,
     lines:getComputedStyle(el,'::before').backgroundImage
    }));
    assert.ok(clip.startsWith('polygon(')&&clip===shape.clip,'Future speed and RPM share the original clipped shape');
    assert.ok(shape.lines.includes('url(')&&shape.lines===bg,'Future has two nested lines on both faces');
   }
   if(theme==='motorsport'){
    const scale=dial.locator('.drive-sport-scale'), number=dial.locator('.dial-inner b'), parts=scale.locator('.drive-sport-track i');
    const style=await dial.evaluate(el=>getComputedStyle(el).backgroundImage);
    assert.ok(style.includes('url(')&&style===bg,'Motorsport uses a shared sloped frame');
    assert.equal(transform,'none','only the decoration is sloped, not the reading');
    const [scaleBox,numberBox]=await Promise.all([scale.boundingBox(),number.boundingBox()]);
    assert.ok(scaleBox&&numberBox&&scaleBox.y+scaleBox.height<=numberBox.y+2,'speed tracks sit above the value '+JSON.stringify([scaleBox,numberBox]));
    assert.equal(await parts.count(),20);
    const fill=()=>parts.evaluateAll(nodes=>nodes.reduce((sum,node)=>sum+Number(node.style.getPropertyValue('--drive-segment-fill')||0),0));
    assert.equal(await fill(),0);
    const report=(source,kmh)=>page.evaluate(({source,kmh})=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source,kmh}})),{source,kmh});
    await report('gps',82);assert.ok(Math.abs(await fill() - 82/240*20)<.0001);
    assert.equal(await dial.getAttribute('data-live-gauge-ready'),'true');
    await report('none',82);assert.equal(await fill(),0);
    assert.equal(await dial.getAttribute('data-live-gauge-ready'),'false');
   }
   const panels=await page.locator('.auto-cluster .hero-tile').evaluate(el=>['::before','::after'].map(p=>{
    const c=getComputedStyle(el,p);
    return {content:c.content,area:c.gridArea,rim:c.borderTopColor,pointer:c.pointerEvents};
   }));
   if(theme==='retro'){
    assert.match(bg,/rgb\(255, 241, 204\)/,'Retro ivory ring');
    const areas=await page.locator('.auto-cluster .hero-tile').evaluate(el=>
     [el.querySelector('.precision-dial-slot'),el.querySelector('.pro-signature-rpm')].map(n=>getComputedStyle(n).gridArea));
    assert.deepEqual(panels.map(p=>p.area),areas,'both separate panels follow their instrument at every shape');
    assert.ok(panels.every(p=>p.content==='""'&&p.rim==='rgb(130, 114, 79)'&&p.pointer==='none'),'Retro reference frames remain decorative');
   }else assert.ok(panels.every(p=>p.rim!=='rgb(130, 114, 79)'),'Retro panels are scoped to Retro');
   if(theme==='signature'){
    const primary=await dial.evaluate(el=>({
     bg:getComputedStyle(el).backgroundImage,
     rim:getComputedStyle(el,'::after').backgroundImage,
     tickLabels:el.querySelectorAll('.drive-gauge-mark').length
    }));
    assert.ok(primary.bg.startsWith('radial-gradient(')&&primary.rim.startsWith('linear-gradient('),'Signature primary must use the cool reference finish rather than inherited warm artwork');
    assert.ok(primary.tickLabels>3,'the original live speed scale is retained');
   }
   if(theme==='minimal'){
    const frame=dial.locator('.approved-speedometer-frame');
    const rim=await frame.evaluate(el=>{const c=getComputedStyle(el,'::before');return {image:c.backgroundImage,edge:c.borderBottomWidth}});
    assert.ok(rim.image.includes('url(')&&rim.image===bg,'Minimal speed and RPM share the open rim');
    assert.equal(rim.edge,'0px','Minimal primary underline is removed');
   }
   if(['retro','luxury','future','minimal'].includes(theme)){
    const face=dial.locator('.approved-speedometer-live[data-face='+ (theme==='future'?'pro-digital':theme==='minimal'?'pro-minimal':'pro-classic') +']');
    assert.ok(await face.isVisible(),'existing live speed renderer remains selected');
    if(theme!=='future'&&theme!=='minimal'){
    const colors=await dial.evaluate(el=>{
     const face=el.querySelector('.approved-speedometer-frame'),tick=face.querySelector('.as-number');
     return {surface:getComputedStyle(face,'::before').backgroundImage,ink:getComputedStyle(el.querySelector('.dial-inner b')).color,scale:getComputedStyle(tick).fill};
    });
    if(theme==='retro'){
     assert.match(colors.surface,/rgb\(255, 241, 204\)/,'both Retro faces use ivory');
     assert.equal(colors.ink,'rgb(37, 28, 19)');
     assert.equal(colors.scale,colors.ink);
    }else assert.match(colors.surface,/rgb\(30, 26, 18\)/,'Luxury main face uses the reference dark centre without embedded artwork');
    }
    assert.equal(await face.getAttribute('data-available'),'false');
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'gps',kmh:82}})));
    await page.waitForFunction(()=>document.querySelector('.approved-speedometer-live')?.dataset.available==='true');
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'none',kmh:0}})));
    await page.waitForFunction(()=>document.querySelector('.approved-speedometer-live')?.dataset.available==='false');
   }
   const stage=page.locator('.auto-stage'),vehicle=stage.locator('.auto-vehicle');
   const garage=vehicle.locator('[data-auto-action=vehicle]');
   assert.equal(await stage.getAttribute('data-pro-reference-vehicle'),'');
   assert.ok(await vehicle.isVisible(),'real Garage card is visible in both orientations');
   const [clusterBox,vehicleBox,garageBox]=await Promise.all([stage.locator('.auto-cluster').boundingBox(),vehicle.boundingBox(),garage.boundingBox()]);
   assert.ok(clusterBox&&vehicleBox&&vehicleBox.y>=clusterBox.y+clusterBox.height-1,'vehicle band follows the gauge cluster '+JSON.stringify([clusterBox,vehicleBox]));
   assert.ok(garageBox&&garageBox.width>=44&&garageBox.height>=44,'existing Garage button retains a 44px hit target');
   assert.equal(await garage.getAttribute('data-vehicle-id'),null,'the empty Garage scene never treats art as a selected vehicle');
   assert.equal(await dash.textContent(),'—');
   const a=await dial.boundingBox(),b=await rpm.boundingBox();
   assert.ok(a&&b&&Math.min(a.width,b.width)>=64&&Math.min(a.height,b.height)>=(['future','motorsport','minimal'].includes(theme)?54:64),'paired faces must both be visible '+JSON.stringify([a,b]));
   assert.ok(h>w?a.y+a.height<=b.y+1:(a.x+a.width<=b.x+1||b.x+b.width<=a.x+1),'gauge faces collide '+JSON.stringify([a,b]));
   if(['signature','luxury','retro','future','motorsport','minimal'].includes(theme)){
    assert.ok(Math.abs(a.width-b.width)<=1&&Math.abs(a.height-b.height)<=1,
     theme+' reference uses two equally sized faces '+JSON.stringify([a,b]));
    assert.ok(h>w?Math.abs(a.x+a.width/2-b.x-b.width/2)<=1:Math.abs(a.y+a.height/2-b.y-b.height/2)<=1,
     theme+' faces must line up along their shared visual axis '+JSON.stringify([a,b]));
    const hero=await page.locator('.auto-cluster .hero-tile').boundingBox();
    for(const element of [a,b,...await Promise.all([
      page.locator('.hero-tile .drive-speed-source-shortcut').boundingBox(),
      page.locator('.hero-tile .cyber-instruments').boundingBox()
    ])]){
     assert.ok(hero&&element&&element.x>=hero.x-1&&element.y>=hero.y-1&&
      element.x+element.width<=hero.x+hero.width+1&&element.y+element.height<=hero.y+hero.height+1,
      'each real instrument or readout stays in the cluster '+JSON.stringify([hero,element]));
    }
   }
   await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-active-vehicle',{detail:{vehicleId:'qa-a'}})));
   const send=(vehicleId,source,offset,value,connected=true)=>page.evaluate(({vehicleId,source,offset,value,connected})=>
     window.dispatchEvent(new CustomEvent('tabloh-obd-readings',{detail:{connected,vehicleId,rows:[
       {pid:'0C',timestamp:Date.now()+offset,reading:{pid:'0C',value,unit:'rpm',source}}
     ]}})),{vehicleId,source,offset,value,connected});
   await send('qa-a','estimated',0,1600);assert.equal(await dash.textContent(),'—');
   await send('qa-b','obd-mode01-response',0,1600);assert.equal(await dash.textContent(),'—');
   await send('qa-a','obd-mode01-response',-6000,1600);assert.equal(await dash.textContent(),'—');
   await send('qa-a','obd-mode01-response',0,0);assert.equal(await rpm.getAttribute('data-quality'),'live','zero RPM is a reading');
   await send('qa-a','obd-mode01-response',0,1600);assert.equal(await dash.textContent(),await page.evaluate(()=>new Intl.NumberFormat(document.documentElement.lang).format(1600)));
   await send('qa-a','obd-mode01-response',0,1600,false);assert.equal(await dash.textContent(),'—');
   await send('qa-a','obd-mode01-response',0,1600);
   await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-active-vehicle',{detail:{vehicleId:'qa-b'}})));
   assert.equal(await dash.textContent(),'—','vehicle change clears old reading');
   if(process.env.TABLOH_SIGNATURE_CAPTURES){
    await fs.mkdir(process.env.TABLOH_SIGNATURE_CAPTURES,{recursive:true});await page.screenshot({path:path.join(process.env.TABLOH_SIGNATURE_CAPTURES,theme+'-'+w+'-'+h+'-'+lang+'.png'),animations:'disabled'});
   }
   await page.evaluate(()=>{TablohAppearanceRuntime.deactivate('drive');document.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:'drive'}}))});
   await rpm.waitFor({state:'hidden'});
   assert.equal(await stage.getAttribute('data-pro-reference-vehicle'),null,'legacy scene returns after deactivation');
   await page.close();
   console.log('PASS '+theme+' paired faces '+w+'x'+h+' '+lang+': real same-vehicle RPM only');
  }
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
