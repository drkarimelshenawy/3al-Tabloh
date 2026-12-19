'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const site=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const css=process.env.TABLOH_STUDIO_CSS||null;
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost'),f=path.resolve(site,'.'+u.pathname);
 if(!f.startsWith(site+path.sep))return res.writeHead(404).end();
 try{const buf=await fs.readFile(css&&u.pathname==='/cockpit/live-design.css'?css:f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(buf)}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const errors=[];
  for(const [mode,locale,sizes] of [['autohome','ar',[[1024,540],[640,320],[390,844],[320,490]]],['drive','en',[[1280,760],[810,398],[390,844]]]]){
   const page=await browser.newPage({viewport:{width:1024,height:540},hasTouch:true,isMobile:true,serviceWorkers:'block'});
   page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(lang=>{localStorage.setItem('3at-lang',lang);for(const mode of ['autohome','drive'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');},locale);
   await page.goto(origin+'/cockpit/index.html?mode='+mode+'&appearance=1');
   const studio=page.locator('#live-design'),launch=page.locator('.appearance-hub [data-appearance-entry=theme]');
   await launch.waitFor();
   if(!await launch.isVisible())await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}})));
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:0,timestamp:Date.now()}})));
   await launch.click();await studio.waitFor();
   const category=studio.locator('.live-category'),footer=studio.locator('.live-footer');
   for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await category.selectOption('vehicleArt');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const info=await page.evaluate(()=>{
     const studio=document.querySelector('#live-design'),scan=s=>studio.querySelector(s),box=n=>n.getBoundingClientRect();
     const rect=n=>{const b=box(n);return {x:b.x,y:b.y,r:b.right,b:b.bottom,w:b.width,h:b.height};};
     const list=scan('.live-list'),nav=scan('.live-nav'),console=scan('.live-console');
     const buttons=[scan('.live-category'),scan('.live-expand'),...scan('.live-footer').querySelectorAll('button')];
     const note=scan('.appearance-vehicle-note');
     return {width:innerWidth,height:innerHeight,console:rect(console),list:rect(list),cockpit:rect(document.getElementById('cockpit')),foot:rect(scan('.live-footer')),nav:getComputedStyle(nav).display,
      navX:[nav.scrollWidth,nav.clientWidth],listX:[list.scrollWidth,list.clientWidth],dialogX:[studio.scrollWidth,studio.clientWidth],bodyOverflow:getComputedStyle(list).overflowY,
      buttons:buttons.map(rect),note:note?rect(note):null};
    });
    const label=mode+' '+locale+' '+width+'×'+height+' '+JSON.stringify(info);
    assert.ok(info.console.h>0&&info.list.h>=92,label);
    assert.ok(info.buttons.every(r=>r.x>=-1&&r.y>=-1&&r.r<=width+1&&r.b<=height+1&&r.h>=44),label);
    assert.ok(new Set(info.buttons.slice(2).map(r=>Math.round(r.y))).size===1,'footer wraps '+label);
    assert.ok(info.listX[0]<=info.listX[1]+1&&info.dialogX[0]<=info.dialogX[1]+1,label);
    assert.ok(info.nav==='none'||info.navX[0]<=info.navX[1]+1,label);
    assert.equal(info.bodyOverflow,'auto');
    assert.ok(!info.note||info.note.w>=info.listX[1]-12,'descriptive note must span the list '+label);
    assert.ok(width>height?info.cockpit.r<=info.console.x+2:info.cockpit.b<=info.console.y+2,'preview overlaps the controls '+label);
    const before=await footer.boundingBox();
    await studio.locator('.live-list').evaluate(n=>{n.scrollTop=n.scrollHeight});
    const after=await footer.boundingBox();
    assert.deepEqual(after,before,'scrolling widget list must not move actions');
    if(process.env.TABLOH_STUDIO_CAPTURE)await page.screenshot({path:path.join(process.env.TABLOH_STUDIO_CAPTURE,mode+'-'+width+'x'+height+'.png'),animations:'disabled'});
    console.log('PASS responsive studio',mode,locale,width,height,'list',Math.round(info.list.h));
   }
   await category.selectOption('theme');await studio.locator('[data-value=crystal]').click();
   await studio.locator('[data-appearance-compare]').click();assert.ok(await studio.locator('.live-save').isDisabled());
   await studio.locator('[data-appearance-compare]').click();assert.equal(await studio.locator('.live-save').isEnabled(),true);
   await studio.locator('.live-expand').click();
   assert.equal(await page.locator('#cockpit').evaluate(n=>getComputedStyle(n).transform),'none');
   await page.keyboard.press('Escape');assert.ok(await studio.locator('.live-save').isVisible());
   await footer.locator('button').first().click();await studio.waitFor({state:'hidden'});
   assert.equal(await page.locator('body').getAttribute('data-live-design'),null);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
