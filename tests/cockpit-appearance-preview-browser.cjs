'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const modes=[
 ['drive',1024,500,'en','night-gt'],
 ['drive',390,844,'ar','day-sport'],
 ['drive',640,240,'ar','night-gt'],
 ['autohome',390,844,'ar','lounge'],
 ['autohome',1024,350,'en','studio']
];
const newFaces=['track-sport','pit-lane','apex-gt','light-arc','road-sport','blue-hud'];
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
async function run(){
 const server=http.createServer((req,res)=>{
  const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!p.startsWith(root+path.sep))return res.writeHead(404).end();
  fs.readFile(p,(err,body)=>res.writeHead(err?404:200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'}).end(err?null:body));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
  for(const [mode,width,height,lang,theme] of modes){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];page.setDefaultTimeout(6000);
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(lang=>localStorage.setItem('3at-lang',lang),lang);
   await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
   const url='http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode='+mode;
   const panel=page.locator('#driveLauncherPanel'),host=panel.locator('#cockpit-settings-'+mode+'-theme');
   const popup=page.locator('#cockpitAppearancePreview'),apply=popup.locator('.cockpit-preview-save'),cancel=popup.locator('.cockpit-preview-cancel');
   const back=()=>page.evaluate(()=>window.TablohCockpitBack.handle());
   const saved=()=>page.evaluate(mode=>localStorage.getItem('3al-tabloh:cockpit-appearance:v1:'+mode),mode);
   const showChoices=async()=>{
    await page.locator(mode==='drive'?'.auto-dock [data-auto-action=settings]':'.precision-sidebar [data-auto-action=settings]').click();
    await panel.locator('[data-settings-section=theme]').click();
   };
   try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await showChoices();
    const first=host.locator('[data-cockpit-choice=theme][value="'+theme+'"]');
    await first.click();await popup.waitFor();
    assert.equal(await page.locator('body').getAttribute('data-cockpit-theme'),null,'preview must not apply live');
    assert.equal(await saved(),null,'preview must not write storage');
    const themeArt=popup.locator('svg.cockpit-preview-diagram:visible');
    assert.equal(await themeArt.count(),1);
    const themeBox=await themeArt.boundingBox();
    assert.ok(themeBox&&themeBox.width>=120&&themeBox.height>=82,'Theme preview must be an illustration, not an icon');
    assert.equal(await popup.locator('.cockpit-preview-samples').isVisible(),false);
    assert.ok(await back());await popup.waitFor({state:'hidden'});
    await first.evaluate(b=>{if(document.activeElement!==b)throw Error('Preview Back must restore focus')});
    assert.equal(await panel.evaluate(p=>p.open),true);
    await first.click();await apply.click();await popup.waitFor({state:'hidden'});
    assert.equal(await page.locator('body').getAttribute('data-cockpit-theme'),theme);
    assert.equal(JSON.parse(await saved()).theme,theme);
    if(mode==='drive'){
     const dial=page.locator('.auto-cluster .dial');
     const setSpeed=(kmh,age=0)=>page.evaluate(({kmh,age})=>window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'test',kmh,timestamp:Date.now()-age}})),{kmh,age});
     for(const face of newFaces){
      const choice=host.locator('[data-cockpit-choice=gauge][value="'+face+'"]');
      await choice.click();await popup.waitFor();
      const stage=popup.locator('.cockpit-preview-gauge-stage');
      assert.ok(await stage.locator('svg').count()>0,face+' missing actual preview');
      assert.match(await stage.textContent(),/80/);
      const frame=await stage.locator('.approved-speedometer-preview').boundingBox(), container=await stage.boundingBox();
      assert.ok(frame&&container&&frame.y>=container.y-1&&frame.y+frame.height<=container.y+container.height+1,'Gauge should not be clipped');
      await setSpeed(54);
      assert.equal(await dial.locator('.dial-inner b').textContent(),'54');
      await popup.locator('.cockpit-preview-speed[value="205"]').click();
      assert.match(await stage.textContent(),/205/);
      assert.equal(await dial.locator('.dial-inner b').textContent(),'54','preview speed must not affect live reading');
      if(process.env.TABLOH_PREVIEW_CAPTURES&&width===1024&&['track-sport','blue-hud','road-sport'].includes(face)){
       await page.screenshot({path:path.join(process.env.TABLOH_PREVIEW_CAPTURES,face+'-picker.png')});
      }
      const prior=await saved();
      await cancel.click();await popup.waitFor({state:'hidden'});
      assert.equal(await saved(),prior,'cancel preserves storage');
      await choice.click();await apply.click();await popup.waitFor({state:'hidden'});
      assert.equal(await page.locator('body').getAttribute('data-cockpit-gauge'),face);
      assert.equal(JSON.parse(await saved()).gauge,face);
      await setSpeed(205);assert.equal(await dial.locator('.dial-inner b').textContent(),'205');
      await setSpeed(0,18000);assert.equal(await dial.locator('.dial-inner b').textContent(),'—','expired signal must be missing, not zero');
     }
    }else{
     assert.equal(await host.locator('[data-cockpit-choice=gauge]').count(),0);
     if(process.env.TABLOH_PREVIEW_CAPTURES){
      await first.click();await popup.waitFor();
      await page.screenshot({path:path.join(process.env.TABLOH_PREVIEW_CAPTURES,theme+'-picker.png')});
      await cancel.click();await popup.waitFor({state:'hidden'});
     }
    }
    await page.reload();await page.waitForFunction(theme=>document.body.dataset.cockpitTheme===theme,theme);
    if(mode==='drive')assert.equal(await page.locator('body').getAttribute('data-cockpit-gauge'),'blue-hud');
    assert.deepEqual(errors,[],errors.join('\n'));
    console.log(mode,width+'x'+height,lang,'appearance preview passed');
   }finally{await page.close()}
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
}
run().catch(e=>{console.error(e);process.exitCode=1});
