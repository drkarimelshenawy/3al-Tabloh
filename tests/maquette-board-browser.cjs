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
  for(const [locale,width,height] of [['ar',1024,550],['ar',390,844]]){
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
   await studio.locator('[data-value=circuit]').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();


   const stage=page.locator('#cockpit>.auto-stage');
   const board=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar');
   const editor=page.locator('#unifiedStatusBar').getByRole('button',{name:'تعديل الكروت'});
   async function open(){await stationary();await editor.click();await board.waitFor();}
   const select=async id=>board.locator('[data-board-card='+id+'] .theme-board-move').click();
   const add=async id=>{
    await toolbar.getByRole('button',{name:'إضافة ويدجت'}).click();
    await page.locator('.theme-board-picker [data-widget-id='+id+']').click();
    await board.locator('[data-board-card='+id+']').waitFor();
   };
   await open();
   await select('vehicle');
   await toolbar.getByRole('button',{name:'إزالة الكارت'}).click();
   await add('maquette');await select('maquette');
   const widget=stage.locator('.maquette-widget'),options=toolbar.locator('select.maquette-widget-picker');
   assert.equal(await options.inputValue(),'sedan-side');
   await options.selectOption('suv-rear');
   assert.equal(await widget.getAttribute('data-maquette-variant'),'suv-rear');
   assert.ok(await widget.locator('svg [d]').count()>0);
   assert.deepEqual(await widget.evaluate(n=>{const css=getComputedStyle(n);return [css.backgroundColor,css.borderTopWidth,css.boxShadow]}),['rgba(0, 0, 0, 0)','0px','none']);
   await toolbar.getByRole('button',{name:'تراجع',exact:true}).click();
   assert.equal(await widget.getAttribute('data-maquette-variant'),'sedan-side');
   await select('maquette');await options.selectOption('suv-rear');
   await toolbar.getByRole('button',{name:'حفظ',exact:true}).click();
   await board.waitFor({state:'detached'});
   await page.reload();await widget.waitFor();
   assert.equal(await widget.getAttribute('data-maquette-variant'),'suv-rear');
   const stored=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('3alTablohDB');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
     const db=request.result,read=db.transaction('settings').objectStore('settings').get('activeVehicleId');
     read.onsuccess=()=>{resolve(read.result?.value);db.close()};read.onerror=()=>reject(read.error);
    };
   }));
   assert.equal(stored,'silver');
   console.log('PASS maquette add, shape/angle, transparent artwork, undo, reload and Garage isolation: '+width+'x'+height);
   await page.goto(host+'/cockpit/index.html?mode=drive&appearance=1');await stationary();
   await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
   await studio.locator('[data-value=circuit]').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();
   await page.locator('#unifiedStatusBar [data-chrome-action=edit]').click();await board.waitFor();
   await select('vehicle');await toolbar.getByRole('button',{name:'إزالة الكارت'}).click();
   await add('maquette');await select('maquette');await options.selectOption('pickup-front');
   await toolbar.getByRole('button',{name:'حفظ',exact:true}).click();await board.waitFor({state:'detached'});
   await page.reload();await widget.waitFor();
   assert.equal(await widget.getAttribute('data-maquette-variant'),'pickup-front');
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance'}})));
   await widget.waitFor({state:'detached'});
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));
   await widget.waitFor();
   assert.equal(await widget.getAttribute('data-maquette-variant'),'pickup-front');
   console.log('PASS Drive maquette appearance and parked layout restore: '+width+'x'+height);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
