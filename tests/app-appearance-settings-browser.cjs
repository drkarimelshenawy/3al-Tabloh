'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'.');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(bytes)}
  catch{res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const [theme,lang,width,height] of [['light','ar',390,844],['dark','en',320,740],['dark','ar',780,392]]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'allow',reducedMotion:'reduce'});
   page.setDefaultTimeout(11000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({theme,lang})=>{if(!localStorage.getItem('3at-theme'))localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');
   await page.locator('.onboarding-v05').waitFor();

   await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{
     const db=q.result,tx=db.transaction(['vehicles','settings'],'readwrite'),stamp=new Date().toISOString();
     tx.objectStore('vehicles').put({id:'fixture',status:'active',make:'Chevrolet',model:'Lanos',year:2019,currentOdometer:100,vehicleKind:'car',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture'],['uiIntroVersion',version],['localProfile',{name:'Fixture',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
    };
   }),require('../package.json').version);

   await page.goto(origin+'/index.html#/settings');
   await page.getByText(lang==='ar'?'المظهر':'Appearance',{exact:true}).click();
   const panel=page.locator('.app-appearance-clean'), mode=panel.locator('#gproMode');
   await panel.waitFor();
   assert.equal(await panel.locator('#appAppearanceTools').isVisible(),false);
   assert.equal(await panel.locator('.pg7-preview').count(),1);
   assert.ok((await panel.locator('.pg7-preview').boundingBox()).height<120);
   assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   for(const control of await panel.locator('.app-mode-choice,.pg7-background-grid button,.gpro-accent-grid button').all()){
    assert.ok((await control.boundingBox()).height>=44);
   }
   if(process.env.TABLOH_APPEARANCE_CAPTURE&&lang==='ar'&&width===390){
    await page.evaluate(async()=>{await document.fonts.ready});
    await page.screenshot({path:process.env.TABLOH_APPEARANCE_CAPTURE,animations:'disabled'});
   }
   const choose=val=>mode.locator('label').filter({has:page.locator('input[value="'+val+'"]')}).click();
   await choose('dark');
   assert.equal(await page.locator('html').getAttribute('data-gpro-theme'),'dark');
   await panel.locator('[data-pg7-background=titanium]').click();
   await panel.locator('[data-gpro-accent=blue]').click();
   assert.equal(await page.locator('html').getAttribute('data-gpro-background'),'titanium');
   assert.equal(await page.locator('html').getAttribute('data-gpro-accent'),'blue');
   await page.reload();
   await panel.waitFor();
   assert.equal(await mode.locator('[value=dark]').isChecked(),true);
   assert.equal(await panel.locator('[data-pg7-background=titanium]').getAttribute('aria-pressed'),'true');
   assert.equal(await panel.locator('[data-gpro-accent=blue]').getAttribute('aria-pressed'),'true');
   await choose('auto');
   assert.equal(await page.evaluate(()=>localStorage.getItem('3at-theme')),null);
   const open=()=>panel.locator('.app-appearance-advanced summary').click();
   const apply=panel.locator('[data-p7-action=apply]'),revert=panel.locator('[data-p7-action=revert]');
   await open();
   assert.equal(await apply.isDisabled(),true);
   assert.equal(await revert.isDisabled(),true);
   const shortcut=panel.getByRole('button',{name:'Drive Mode',exact:true});
   assert.equal(await shortcut.isVisible(),true);
   await page.evaluate(()=>TablohAppearanceIntegration.saveProfile(localStorage,{surface:'app',theme:'luxury',display:'light'}));
   await panel.locator('[data-p7-controls]').dispatchEvent('p7-refresh');
   await apply.click();
   assert.equal(await page.locator('html').getAttribute('data-p7-surface'),'app');
   assert.equal(await apply.isEnabled(),true);
   await revert.click();
   assert.notEqual(await page.locator('html').getAttribute('data-p7-surface'),'app');
   assert.equal(await panel.locator('[data-gpro-accent=blue]').getAttribute('aria-pressed'),'true');
   await panel.locator('[data-p7-action=open]').click();
   await page.waitForURL(u=>u.pathname.endsWith('/design-studio/index.html')&&u.searchParams.get('surface')==='app');
   assert.deepEqual(errors,[]);
   await page.close();console.log('PASS '+lang+' '+theme+' '+width+'×'+height);
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
