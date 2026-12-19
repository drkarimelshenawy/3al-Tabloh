'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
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
  const page=await browser.newPage({viewport:{width:1096,height:760},serviceWorkers:'block'});
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());

  const shot=async id=>{if(process.env.TABLOH_CAPTURES)await page.screenshot({path:path.join(process.env.TABLOH_CAPTURES,id+'.png'),animations:'disabled'})};
  const active='3al-tabloh:appearance-active:v1',profiles='3al-tabloh:design-studio:surface-profiles:v1';
  const snapshot=()=>page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[active,profiles]);
  await page.goto(origin+'/design-studio/index.html?surface=drive');
  await page.click('#studio-tools [data-group="time"]');
  assert.ok(await page.isVisible('#field-clock'));
  assert.ok(!await page.isVisible('#field-theme'));
  await page.selectOption('#field-clock','luxury');
  await page.click('#surface-save');
  await page.click('#studio-tools [data-group="all"]');
  await page.locator('#settings-title').scrollIntoViewIfNeeded();
  console.log('PASS Studio field filters and saved profile');
  for(const mode of ['drive','autohome']){
   await page.setViewportSize({width:810,height:398});
   await page.addInitScript(()=>{localStorage.setItem('3at-lang','ar');for(const mode of ['drive','autohome'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done')});
   await page.goto(origin+'/cockpit/index.html?mode='+mode);
   await page.waitForTimeout(1450);
   const open=async()=>{await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}})));await page.waitForTimeout(250)};
   await open();
   const drive=mode==='drive';
   const launch=()=>page.click('.live-launch');
   const choose=async(field,value)=>{
    await page.selectOption('.live-category',field);
    await page.click('#live-design [data-value="'+value+'"]')
   };
   const before=await snapshot();
   await shot('menu-'+mode);
   await page.fill('.live-search','جراج');
   await page.press('.live-search','Enter');
   assert.ok(await page.isVisible('#cockpit-settings-'+mode+'-vehicle'));
   if(!drive)assert.ok(await page.isVisible('[data-vehicle-studio]'));
   await page.fill('.live-search','');
   await launch();
   for(const [width,height] of [[640,320],[360,740],[1280,720],[810,398]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>document.querySelector('.live-save').getBoundingClientRect().width>0);
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.live-footer button,.live-expand,.live-category')].every(el=>{
     const b=el.getBoundingClientRect();
     return b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&b.height>=44
    })),mode+' '+width)
   }
   if(drive){
    await page.click('.appearance-preset-tools summary');
    await page.getByRole('button',{name:/المحفوظ|^Saved$/}).click();
    assert.equal(await page.getAttribute('body','data-p7-clock'),'luxury')
   }
   await page.selectOption('.live-category','layout');
   assert.equal(await page.locator('#live-design .appearance-layout-legacy,[data-value=carmate]').count(),0);
   await choose('display','dark-blue');
   await choose(drive?'gauge':'clock',drive?'theme':'analog');
   await choose('theme',drive?'obsidian':'egyptian-gt');
   if(process.env.TABLOH_PHASE2_PERF==='1'){
    const cdp=await page.context().newCDPSession(page);
    const measure=async()=>{
     await cdp.send('HeapProfiler.collectGarbage');
     const {usedSize}=await cdp.send('Runtime.getHeapUsage');
     const {nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
     return {usedSize,nodes,jsEventListeners}
    };
    const cycle=()=>page.evaluate(async end=>{
     for(const theme of ['titanium-metal','crystal',end==='obsidian'?'egyptian-gt':'obsidian',end]){
      document.querySelector('#live-design [data-value="'+theme+'"]').click();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(document.body.dataset.p7Theme!==theme)throw Error('preview failed '+theme)
     }
    },drive?'obsidian':'egyptian-gt');
    await cycle();
    const start=await measure();
    for(let n=0;n<10;n++)await cycle();
    const end=await measure();
    await cdp.detach();
    console.log('SWITCH',JSON.stringify({mode,switches:40,start,end}));
    assert.equal(await page.locator('#live-design[open]').count(),1);
    assert.equal(await page.locator(drive?'.deck-face':'.precision-home-clock').count(),1);
    assert.deepEqual(await snapshot(),before)
   }
   const theme=await page.getAttribute('body','data-p7-theme');
   assert.equal(theme,drive?'obsidian':'egyptian-gt');
   await page.waitForTimeout(300);await shot('editor-'+mode);
   await page.click('[data-appearance-compare]');
   assert.equal(await page.getAttribute('body','data-p7-theme'),null);
   assert.ok(await page.isDisabled('.live-save'));
   await page.click('[data-appearance-compare]');
   assert.deepEqual(await snapshot(),before);
   await page.press('body','Escape');
   await page.waitForSelector('#live-design',{state:'hidden'});
   assert.deepEqual(await snapshot(),before);
   await launch();
   await choose('theme','crystal');
   await page.selectOption('.live-category','layout');
   assert.equal(await page.locator('#live-design .appearance-layout-legacy,[data-value=carmate]').count(),0);
   await choose('display','light');
   await page.setViewportSize({width:412,height:830});
   await page.waitForTimeout(340);
   await shot('portrait-'+mode);
   await page.click('.live-expand');
   assert.equal(await page.locator('#cockpit').evaluate(n=>getComputedStyle(n).transform),'none');
   await page.keyboard.press('Escape');
   assert.ok(await page.isVisible('.live-save'));
   // A concurrent writer must win. Reverting this fixture is test-only.
   await page.evaluate(key=>localStorage.setItem(key,localStorage.getItem(key)+' '),profiles);
   await page.click('.live-save');
   await page.waitForFunction(()=>/Design changed|تغيّر التصميم/.test(document.querySelector('.live-note')?.textContent||''));
   assert.ok(await page.isVisible('#live-design'));
   assert.equal((await snapshot())[0],before[0]);
   await page.evaluate(([key,value])=>localStorage.setItem(key,value),[profiles,before[1]]);
   await page.evaluate(key=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
     if(k===key){Storage.prototype.setItem=set;throw new DOMException('quota','QuotaExceededError')}
     return set.call(this,k,v)
    }
   },active);
   await page.click('.live-save');
   await page.waitForFunction(()=>/Save failed|تعذّر الحفظ/.test(document.querySelector('.live-note')?.textContent||''));
   assert.deepEqual(await snapshot(),before);
   await page.click('.live-save');
   await page.waitForSelector('#live-design',{state:'hidden'});
   const after=await snapshot(),surfaces=JSON.parse(after[0]).surfaces;
   assert.deepEqual(surfaces[mode],JSON.parse(after[1]).profiles[mode]);
   if(!drive)assert.deepEqual(surfaces.drive,JSON.parse(before[0]).surfaces.drive);
   await page.reload();await page.waitForSelector('body[data-p7-theme=crystal]');
   await page.waitForTimeout(1250);await open();await launch();await choose('theme','titanium-metal');
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:35}})));
   await page.waitForSelector('#live-design',{state:'hidden',timeout:2200});
   assert.equal(await page.getAttribute('body','data-p7-theme'),'crystal');
   assert.deepEqual(await snapshot(),after);
   console.log('PASS',mode,'search, preview, compare, cancel, save, reload and motion lock')
  }
  assert.deepEqual(errors,[])
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
