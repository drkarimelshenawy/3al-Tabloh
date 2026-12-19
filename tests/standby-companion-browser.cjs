/* Run with: TABLOH_CHROMIUM_EXECUTABLE=/path/to/chromium node --test tests/standby-companion-browser.cjs */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {styles,isArt,render,pick,movingRoadAllowed}=require('../cockpit/standby-companion.js');
const {preferences}=require('../cockpit/autohome-standby.js');
const key='3al-tabloh:autohome:standby:v1';
const fixture=`<!doctype html><html lang="ar" dir="rtl"><head><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/autohome-standby.css"><link rel="stylesheet" href="/standby-companion.css">
<style>.standby-settings{max-height:88dvh;max-width:86vw}.standby-settings-form label{display:block}</style>
</head><body class="precision-ui" data-runtime="autohome"><div id="cockpit"><div class="runtime-bar auto-status"></div><div class="auto-stage"></div></div>
<div id="driveLauncherPanel"></div><audio id="mediaPlayer"></audio><div class="auto-media"><span id="autoTrack">المحطة</span>
<button class="precision-media-previous">Prev</button><button data-auto-action="play" aria-pressed="false">Play</button><button class="precision-media-next">Next</button></div>
<script>window.addEventListener('tabloh-speed-reading',e=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:e.detail})));</script>
<script src="/standby-companion.js"></script><script src="/autohome-standby.js"></script><script>
window.playHits=0; document.querySelector('.auto-media .precision-media-next').onclick=()=>playHits++;
document.dispatchEvent(new Event('tabloh-cockpit-ready'));</script></body></html>`;
test('six distinct assets, safe defaults, and no repeat of idle expression',()=>{
 const all=styles.map(([id])=>render(id));
 assert.equal(new Set(all).size,6);
 assert.equal(styles.find(([id])=>id==='rafiq-origami')[1],'تحوّل ورقي');
 assert.equal(preferences({companionTheme:'rafiq-stars'}).companionTheme,'rafiq-stars');
 assert.equal(preferences({companionTheme:'rafiq-origami'}).companionTheme,'rafiq-origami');
 for(const svg of all)assert.ok(svg.startsWith('<svg '));
 assert.match(all[3],/rafiq-lane-dash/);assert.match(all[1],/rafiq-dotted/);
 assert.equal(render('invalid'),'');assert.notEqual(pick('blink',()=>0),'blink');
 assert.equal(preferences({theme:'vehicle',companionTheme:'invalid'}).theme,'vehicle');
 assert.equal(preferences({companionTheme:'invalid'}).companionTheme,null);
 const s={autoHome:true,open:true,preview:false,style:'rafiq-pixel',blocked:false,moved:true};
 assert.equal(movingRoadAllowed(s),true);
 for(const [k,v] of Object.entries({autoHome:false,open:false,preview:true,style:'mono',blocked:true,moved:false}))assert.equal(movingRoadAllowed({...s,[k]:v}),false,k);
});
test('real Chromium: preview, orientation, playback routing and driving lockout',async t=>{
 const {chromium}=require('playwright');
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(fixture)}
  const file=path.basename(url.pathname);
  if(!/^(?:autohome-standby|standby-companion)\.(js|css)$/.test(file)){res.statusCode=404;return res.end()}
  res.setHeader('content-type',file.endsWith('.js')?'application/javascript; charset=utf-8':'text/css; charset=utf-8');
  res.end(await fs.readFile(path.join(__dirname,'..','cockpit',file)));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage();page.setDefaultTimeout(4500);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const cfg='.standby-settings', dlg='.tabloh-standby';
 for(const viewport of [{width:915,height:412},{width:390,height:844},{width:640,height:320},{width:320,height:490}]){
  await page.setViewportSize(viewport);await page.goto(url);
  await page.locator('.standby-config').click();
  for(const [id] of styles){
   await page.locator(cfg+' select').first().selectOption(id);
   await page.locator('.standby-preview-action').click();
   await page.locator(dlg+'[open][data-theme="'+id+'"]').waitFor();
   const hasMotion=await page.locator(dlg).evaluate(x=>x.hasAttribute('data-road-flow'));
   assert.equal(hasMotion,id==='rafiq-road');
   if(hasMotion){
    const dash=page.locator('.rafiq-lane-dash').first();
    const before=await dash.evaluate(e=>getComputedStyle(e).transform);await page.waitForTimeout(130);
    assert.notEqual(await dash.evaluate(e=>getComputedStyle(e).transform),before);
   }else if(isArt(id)){
    await page.locator(dlg+'[open][data-art-flow]').waitFor();
    const isPaper=id==='rafiq-origami';
    const sample=await page.locator('.standby-companion-art').evaluate((el,paper)=>{
     const item=el.querySelector(paper?'.rafiq-fold-facet':'.rafiq-star-dot');
     const property=paper?'d':'translate';
     const anim=item.getAnimations()[0];
     const snap=t=>{anim.currentTime=t;return getComputedStyle(item).getPropertyValue(property)};
     anim.pause();
     return [snap(0),snap(paper?6100:6200),snap(paper?10200:12700)];
    },isPaper);
    assert.equal(new Set(sample).size,3,JSON.stringify(sample));
    assert.equal(await page.locator('.standby-companion-art').getAttribute('data-rafiq-expression'),null);
   }else{
    await page.locator('.standby-transport-next').click();
    assert.equal(await page.locator('.standby-companion-art').getAttribute('data-rafiq-expression'),'look-right');
   }
   await page.locator('.standby-transport-play').click();
   assert.equal(await page.locator('.standby-transport-play').getAttribute('aria-pressed'),'true');
   assert.equal(await page.evaluate(()=>playHits),0);
   const overlap=await page.evaluate(()=>{
    const r=s=>document.querySelector(s).getBoundingClientRect(), artwork=r('.standby-companion-art'), buttons=r('.standby-transport'), title=r('.standby-watch');
    return artwork.height<=28||artwork.y<title.bottom-1||artwork.bottom>buttons.y;
   });
   assert.equal(overlap,false,JSON.stringify(viewport));
   await page.locator('.standby-preview-close').click();
   await page.locator(dlg+'[open]').waitFor({state:'hidden'});
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  }
 }
 for(const id of ['rafiq-origami','rafiq-stars']){
  await page.locator(cfg+' select').first().selectOption(id);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('.standby-preview-action').click();
  await page.locator(dlg+'[open][data-theme="'+id+'"]').waitFor();
  assert.equal(await page.locator(dlg+'[data-art-flow]').count(),0);
  assert.equal(await page.locator('.standby-companion-art').evaluate(e=>e.getAnimations({subtree:true}).length),0);
  await page.locator('.standby-preview-close').click();
  await page.locator(dlg+'[open]').waitFor({state:'hidden'});
 }
 await page.emulateMedia({reducedMotion:'no-preference'});
 const checkbox=page.getByRole('checkbox',{name:'تحريك الشخصية والطريق'});
 await checkbox.uncheck();
 await page.locator('.standby-preview-action').click();
 await page.locator(dlg+'[open][data-theme=rafiq-stars]').waitFor();
 assert.equal(await page.locator(dlg+'[data-art-flow]').count(),0);
 await page.locator('.standby-preview-close').click();
 await page.locator(dlg+'[open]').waitFor({state:'hidden'});
 await checkbox.check();
 await page.locator(cfg+' [type=submit]').click();
 assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).companionTheme,key),'rafiq-stars');
 await page.reload();
 await page.locator('.standby-open').click();
 await page.locator(dlg+'[open][data-art-flow][data-theme=rafiq-stars]').waitFor();
 await page.locator('.standby-transport').waitFor({state:'hidden'});
 await page.mouse.click(8,8);
 await page.locator(dlg+'[open]').waitFor({state:'hidden'});
 await page.waitForFunction(()=>!history.state?.tablohAutoHomeStandby);
 await page.locator('.standby-config').click();
 await page.locator(cfg+' select').first().selectOption('rafiq-pixel');
 await page.locator(cfg+' [type=submit]').click();
 assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).companionTheme,key),'rafiq-pixel');
 await page.reload();await page.locator('.standby-open').click();
 await page.locator(dlg+'[open][data-theme=rafiq-pixel]').waitFor();
 await page.locator('.standby-transport').waitFor({state:'hidden'});
 await page.locator('.standby-companion-wave').waitFor({state:'hidden'});
 await page.waitForFunction(()=>document.querySelector('.standby-companion-art')?.dataset.rafiqExpression);
 await page.mouse.click(8,8);
 await page.locator(dlg+'[open]').waitFor({state:'hidden'});
 await page.waitForFunction(()=>!history.state?.tablohAutoHomeStandby);
 await page.locator('.standby-open').click();
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-media-session',{detail:{id:'test',title:'مزيكا',playing:true}})));
 await page.locator('.standby-transport-next').click();assert.equal(await page.evaluate(()=>playHits),1);
 await page.evaluate(()=>{window.radioHits=[]; window.TablohRadio={board:{read:()=>({active:true,canToggle:true,canStep:true,playing:true,station:'راديو حي'}),toggle:()=>radioHits.push('toggle'),step:n=>radioHits.push(n)}};window.dispatchEvent(new Event('tabloh-radio-source'))});
 assert.equal(await page.locator('.standby-track').textContent(),'راديو حي');
 await page.locator('.standby-transport-next').click();
 assert.deepEqual(await page.evaluate(()=>radioHits),[1]);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:44,timestamp:Date.now()}})));
 await page.locator(dlg+'[open][data-rafiq-moving][data-road-flow]').waitFor();
 await page.locator('.standby-transport').waitFor({state:'hidden'});
 assert.equal(await page.locator('.standby-companion-art').getAttribute('data-skin'),'rafiq-road');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator(dlg+'[data-road-flow]').waitFor({state:'detached'});
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance'}})));
 await page.locator(dlg+'[open]').waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);
});
