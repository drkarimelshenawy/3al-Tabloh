'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const site=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/seed')return res.writeHead(200,{'Content-Type':'text/html'}).end('<html lang=en></html>');
 const f=path.resolve(site,'.'+url.pathname);
 if(!f.startsWith(site+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(bytes)}
 catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const host='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const errors=[];
  for(const [locale,width,height] of [['ar',1440,810],['ar',440,900],['ar',800,400],['ar',360,640],['en',1024,600]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
   await page.goto(host+'/seed');
   await page.evaluate(async locale=>{
    localStorage.setItem('3at-lang',locale);
    for(const mode of ['drive','autohome'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
    const time=new Date().toISOString().slice(0,16);
    localStorage.setItem('3al-tabloh:autohome:weather:location:v1',JSON.stringify({city:'cairo'}));
    localStorage.setItem('3al-tabloh:autohome:weather:cache:v1',JSON.stringify({
     key:'cairo',zone:'UTC',fetchedAt:Date.now(),day:time.slice(0,10),modelTime:time,temp:27,max:29,min:19,code:0,isDay:true
    }));
    const connection=await new Promise((resolve,reject)=>{
     const req=indexedDB.open('3alTablohDB',1);
     req.onupgradeneeded=()=>{req.result.createObjectStore('vehicles',{keyPath:'id'});req.result.createObjectStore('settings',{keyPath:'id'})};
     req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    await new Promise((resolve,reject)=>{
     const tx=connection.transaction(['vehicles','settings'],'readwrite');
     const vs=tx.objectStore('vehicles');
     vs.put({id:'silver',make:'Example',model:'Silver',vehicleKind:'car',status:'active',garajShape:'sedan',garajColor:'#9aa0a6'});
     vs.put({id:'blue',make:'Example',model:'Blue',vehicleKind:'car',status:'inactive',garajShape:'suv',garajColor:'#0f3d7a'});
     tx.objectStore('settings').put({id:'activeVehicleId',value:'silver'});
     tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });connection.close();
   },locale);
   page.setDefaultTimeout(7500);page.on('pageerror',e=>errors.push(e.message));
   const stationary=()=>page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:0,timestamp:Date.now()}})));
   await page.goto(host+'/cockpit/index.html?mode=autohome&appearance=1');
   await stationary();
   await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
   const studio=page.locator('#live-design');
   await studio.locator('[data-value=masar]').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();

   const stage=page.locator('#cockpit>.auto-stage[data-masar-board]',{has:page.locator('.auto-board-speed')});
   const speed=stage.locator('.auto-board-speed'),car=stage.locator('.maquette-widget');
   const music=stage.locator('.auto-media'),weather=stage.locator('[data-reference-card=weather]'),trip=stage.locator('[data-home-board-extra=trip]');
   await stage.waitFor();await speed.locator('.masar-speed-scale').waitFor();await car.waitFor();
   assert.equal(await page.locator('body').getAttribute('data-p7-theme'),'masar');
   assert.equal(await page.locator('body').getAttribute('data-masar-road'),'true');
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'none'}})));
   assert.equal(await speed.locator('strong').textContent(),'—');
   for(const widget of [music,weather,trip])assert.equal(await widget.getAttribute('data-theme-board-shape'),'masar');
   const geometry=await stage.evaluate(s=>{
    const r=s.getBoundingClientRect(),keys=['.auto-board-speed','.maquette-widget','.auto-media','[data-reference-card=weather]','[data-home-board-extra=trip]'];
    return {w:innerWidth,h:innerHeight,docW:document.documentElement.scrollWidth,region:[r.left,r.top,r.right,r.bottom],widgets:keys.map(k=>{const q=s.querySelector(k).getBoundingClientRect();return [q.left,q.top,q.right,q.bottom]})};
   });
   assert.ok(geometry.docW<=geometry.w+1,JSON.stringify(geometry));
   for(const [l,t,r,b] of geometry.widgets)assert.ok(l>=geometry.region[0]-1&&t>=geometry.region[1]-1&&r<=geometry.region[2]+1&&b<=geometry.region[3]+1&&r>l&&b>t,JSON.stringify(geometry));
   const [g,c,m,w,tp]=geometry.widgets;
   if(width>height)assert.ok(tp[2]<=c[0]&&w[2]<=c[0]&&m[2]<=c[0]&&g[3]<=c[1]);
   else assert.ok(c[3]<=w[1]&&c[3]<=tp[1]&&w[3]<=m[1]&&tp[3]<=m[1]);
   await page.locator('#unifiedAppDock [data-chrome-action=radio]').click();
   assert.equal(await page.locator('#media-radio-panel').evaluate(n=>n.open),true);
   await page.locator('#localMediaPanel').evaluate(n=>n.open=false);
   if((width===1440||width===440)&&process.env.MASAR_CAPTURE_DIR){
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'running',statistics:true,distanceM:18600,durationMs:1440000}})));
    await page.waitForTimeout(240);
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'gps',kmh:64}})));
    const play=music.locator('[data-auto-action=play]');
    assert.equal(await play.evaluate(b=>getComputedStyle(b).borderTopLeftRadius),'50%');
    assert.notEqual(await play.evaluate(b=>getComputedStyle(b).backgroundColor),'rgba(0, 0, 0, 0)');
    await page.screenshot({path:process.env.MASAR_CAPTURE_DIR+'/Masar-App-'+(width===1440?'Landscape':'Portrait')+'.png'});
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'idle'}})));
   }
   if(width===1440||width===440){
    await stationary();
    const pencil=page.locator('#unifiedStatusBar [data-chrome-action=edit]'),board=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar');
    await pencil.click();await board.waitFor();
    await board.locator('[data-board-card=weather] .theme-board-move').click();
    await toolbar.locator('summary').click();
    const style=toolbar.locator('select[aria-label="شكل الويدجت"]');
    assert.equal(await style.inputValue(),'masar');
    await style.selectOption('square');
    assert.equal(await weather.getAttribute('data-theme-board-shape'),'square');
    const tone=toolbar.locator('input[type=color]');
    await tone.fill('#894526');
    assert.equal(await weather.evaluate(n=>n.style.getPropertyValue('--custom-card-tone')),'#894526');
    await toolbar.getByRole('button',{name:'تراجع',exact:true}).click();
    assert.equal(await weather.evaluate(n=>n.style.getPropertyValue('--custom-card-tone')),'');
    await board.locator('[data-board-card=maquette] .theme-board-move').click();
    const paint=toolbar.locator('select[aria-label="لون الماكيت"]');
    if(!await paint.isVisible())await toolbar.locator('summary').click();
    await paint.selectOption('#0f3d7a');
    assert.equal(await car.getAttribute('data-maquette-paint'),'#0f3d7a');
    const angle=toolbar.locator('select[aria-label="شكل وزاوية الماكيت"]');
    await angle.selectOption('suv-rear');
    assert.equal(await car.getAttribute('data-maquette-variant'),'suv-rear');
    await toolbar.getByRole('button',{name:'حفظ',exact:true}).click();
    await board.waitFor({state:'hidden'});await page.reload();
    assert.equal(await weather.getAttribute('data-theme-board-shape'),'square');
    assert.equal(await car.getAttribute('data-maquette-paint'),'#0f3d7a');
    assert.equal(await car.getAttribute('data-maquette-variant'),'suv-rear');
    const changed=width>height?[440,900]:[1440,810];
    await page.setViewportSize({width:changed[0],height:changed[1]});
    await weather.locator('.ah-weather-now').waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-reference-card=weather]')?.dataset.themeBoardShape==='masar');
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>document.querySelector('[data-reference-card=weather]')?.dataset.themeBoardShape==='square');
    if(width===440){
     await stationary();
     const dock=page.locator('#unifiedAppDock'),settings=page.locator('.unified-dock-dialog');
     await dock.locator('[data-chrome-action=apps]').dispatchEvent('contextmenu');
     await settings.waitFor({state:'visible'});
     await settings.locator('[data-dock-placement=left]').click();
     assert.equal(await page.locator('body').getAttribute('data-unified-dock'),'left');
     const radioRow=settings.locator('.unified-dock-app-row').filter({hasText:'الراديو'});
     await radioRow.getByRole('button',{name:'إخفاء',exact:true}).click();
     assert.equal(await dock.locator('[data-chrome-action=radio]').count(),0);
     await settings.getByRole('button',{name:'إغلاق',exact:true}).click();
     await page.reload();assert.equal(await page.locator('body').getAttribute('data-unified-dock'),'left');
     assert.equal(await dock.locator('[data-chrome-action=radio]').count(),0);
     await page.setViewportSize({width:1440,height:810});
     await page.waitForFunction(()=>document.body.dataset.unifiedDock==='bottom');
     assert.equal(await dock.locator('[data-chrome-action=radio]').count(),1);
    }

   }
   if(width===360){
    await stationary();
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}})));
    await page.locator('.appearance-hub [data-appearance-entry=customize]').click();
    const fields=studio.locator('select:has(option[value=masarRoad])');
    await fields.selectOption('masarRoad');await studio.locator('[data-value=false]').click();
    assert.equal(await page.locator('body').getAttribute('data-masar-road'),'false');
    await fields.selectOption('masarHeader');await studio.locator('[data-value=compact]').click();
    assert.equal(await page.locator('body').getAttribute('data-masar-header'),'compact');
    await fields.selectOption('background');
    await studio.locator('.masar-background-input').fill('#212837');
    assert.equal(await page.locator('body').evaluate(n=>n.style.getPropertyValue('--p7-bg')),'#212837');
    await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});await page.reload();
    assert.equal(await page.locator('body').getAttribute('data-masar-road'),'false');
    assert.equal(await page.locator('body').getAttribute('data-masar-header'),'compact');
    assert.equal(await page.locator('body').evaluate(n=>n.style.getPropertyValue('--p7-bg')),'#212837');
   }
   if(width===1024){
    await page.goto(host+'/cockpit/index.html?mode=drive&appearance=1');await stationary();
    await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
    assert.equal(await studio.locator('[data-value=masar]').count(),0);
    assert.notEqual(await page.locator('body').getAttribute('data-p7-theme'),'masar');
   }
   console.log('PASS Masar live board '+width+'x'+height+' '+locale);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
