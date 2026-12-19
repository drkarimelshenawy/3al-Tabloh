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
  for(const [mode,locale,width,height] of [['autohome','ar',1024,600],['autohome','ar',390,844],['drive','ar',1024,600],['drive','ar',390,844]]){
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
   await page.goto(host+'/cockpit/index.html?mode='+mode+'&appearance=1');
   await stationary();
   await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
   const studio=page.locator('#live-design');
   await studio.locator('[data-value='+(mode==='drive'?'circuit':'masar')+']').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();


   const board=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar');
   const edit=page.locator('#unifiedStatusBar [data-chrome-action=edit]');
   const tile=id=>board.locator('[data-board-card='+id+']');
   const select=id=>tile(id).locator('.theme-board-move').click();
   const action=name=>toolbar.getByRole('button',{name,exact:true});
   const key=mode==='drive'?'3al-tabloh:theme-board:v1:drive:circuit':'3al-tabloh:autohome:pro-layout:v1:identity-grids:v1';
   const record=()=>page.evaluate(key=>localStorage.getItem(key),key);
   const open=async()=>{await stationary();await edit.click();await board.waitFor();};
   const before=await record();
   await open();
   if(mode==='drive'){
    await select('map');
    assert.ok(await action('إزالة الكارت').isDisabled());
    assert.ok(await toolbar.locator('select[aria-label="استبدال الكارت المختار"]').isDisabled());
    await select('speed');assert.ok(await action('إزالة الكارت').isDisabled());
    await select('vehicle');
    const resize=tile('vehicle').locator('[data-board-handle=se]');
    await resize.press('ArrowUp');await resize.press('ArrowUp');
    await action('إضافة ويدجت').click();
    await page.locator('.theme-board-picker [data-widget-id=radio]').click();
    await tile('radio').waitFor();await select('vehicle');
    const a=await tile('vehicle').boundingBox(),b=await tile('radio').boundingBox();
    const first={x:a.x+a.width/2,y:a.y+a.height/2},second={x:b.x+b.width/2,y:b.y+b.height/2};
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first]});
    for(let i=1;i<=10;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:first.x+(second.x-first.x)*i/10,y:first.y+(second.y-first.y)*i/10}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
    const next=await tile('vehicle').boundingBox();
    assert.ok(Math.abs(next.x-b.x)<3&&Math.abs(next.y-b.y)<3,'Drive accepts a touch swap between optional cards');
    await action('إلغاء').click();await board.waitFor({state:'detached'});
    assert.equal(await record(),before);
    await open();

   }else{
    await select('weather');
    const weather=await tile('weather').boundingBox(),trip=await tile('trip').boundingBox();
    await toolbar.locator('summary').click();
    await toolbar.locator('[aria-label="تبديل مكان الويدجت"]').selectOption('trip');
    assert.ok(Math.abs((await tile('weather').boundingBox()).x-trip.x)<3);
    await action('تراجع').click();
    assert.ok(Math.abs((await tile('weather').boundingBox()).x-weather.x)<3);
    await action('إعادة').click();
    assert.ok(Math.abs((await tile('weather').boundingBox()).x-trip.x)<3);
    // Actual touch input, not evaluation of internal geometry helpers.
    const session=await page.context().newCDPSession(page);
    const a=await tile('weather').boundingBox(),b=await tile('trip').boundingBox();
    const start={x:a.x+a.width/2,y:a.y+a.height/2},end={x:b.x+b.width/2,y:b.y+b.height/2};
    assert.ok(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('[data-board-card=weather]')!==null,start));
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
    for(let i=1;i<=12;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+(end.x-start.x)*i/12,y:start.y+(end.y-start.y)*i/12}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await session.detach();
    assert.ok(Math.abs((await tile('weather').boundingBox()).x-weather.x)<3);
   }
   const original=mode==='drive'?'vehicle':'weather';
   await select(original);
   const replace=toolbar.locator('select[aria-label="استبدال الكارت المختار"]');
   await replace.selectOption('radio');
   await tile('radio').waitFor();assert.equal(await tile(original).isVisible(),false);
   await action('تراجع').click();await tile(original).waitFor();
   await action('إلغاء').click();await board.waitFor({state:'detached'});
   assert.equal(await record(),before);
   await open();await select(original);
   await action('إزالة الكارت').click();await tile(original).waitFor({state:'hidden'});
   await action('إضافة ويدجت').click();
   await page.locator('.theme-board-picker [data-widget-id=radio]').click();
   await tile('radio').waitFor();await select('radio');
   const size=await tile('radio').boundingBox();
   const handle=tile('radio').locator('[data-board-handle=se]');
   await handle.press('ArrowLeft');
   assert.ok((await tile('radio').boundingBox()).width<size.width-1);
   await action('حفظ').click();await board.waitFor({state:'detached'});
   const saved=await record();assert.notEqual(saved,before);
   await page.reload();
   await page.locator('.board-radio-widget').waitFor();
   await open();await select('radio');await action('إزالة الكارت').click();
   const alternate=width>height?[390,844]:[1024,600];
   await page.setViewportSize({width:alternate[0],height:alternate[1]});
   await board.waitFor({state:'detached'});
   await page.locator('.theme-board-notice').waitFor();
   assert.equal(await record(),saved,'rotation never writes a draft into either orientation');
   await page.setViewportSize({width,height});await page.locator('.board-radio-widget').waitFor();
   console.log('PASS real editor: '+mode+' '+width+'×'+height+' with touch swap, history, replace, add/remove, resize, reload, and rotation where applicable');
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
