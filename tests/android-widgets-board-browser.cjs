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
   await page.addInitScript(()=>{
    window.widgetCalls=[];
    const media={key:'example.spotify/.PlayerWidget',app:'Spotify',label:'Music player',minWidth:100,minHeight:28,minResizeWidth:72,minResizeHeight:22,resizeMode:3};
    const ids=()=>JSON.parse(localStorage.getItem('test-widget-ids')||'[]');
    const set=list=>localStorage.setItem('test-widget-ids',JSON.stringify(list));
    const host={
     listProviders:async()=>({providers:[media,{...media,key:'example.clock/.Clock',app:'Clock',label:'Clock'}]}),
     preview:async()=>({image:null}),
     bind:async({key})=>{if(window.rejectWidgetBind)throw Error('widget-cancelled');const id=Number(localStorage.getItem('test-last-id')||0)+1;localStorage.setItem('test-last-id',id);set([...ids(),id]);widgetCalls.push(['bind',id]);return {id,...media}},
     remove:async({id})=>{set(ids().filter(x=>x!==id));widgetCalls.push(['remove',id]);},
     sync:async({widgets})=>{widgetCalls.push(['sync',widgets]);return {shown:widgets.map(w=>w.id).filter(id=>ids().includes(id)),missing:[]}},
     addListener:async()=>({remove(){}})
    };
    window.Capacitor={getPlatform:()=> 'android',isNativePlatform:()=>true,isPluginAvailable:n=>n==='TablohWidgets',registerPlugin:()=>host,Plugins:{}};
   });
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

   const board=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar');
   const editor=page.locator('#unifiedStatusBar').getByRole('button',{name:'تعديل الكروت'});
   const open=async()=>{await editor.click();await board.waitFor({state:'visible'});};
   async function choose(){
    await toolbar.getByRole('button',{name:'إضافة ويدجت'}).click();
    const picker=page.locator('.theme-board-picker');await picker.getByRole('button',{name:'ويدجتس التطبيقات'}).click();
    await picker.getByRole('searchbox').fill('spotify');
    await picker.locator('summary').getByText('Spotify',{exact:false}).click();
    await picker.getByRole('button',{name:/Music player/}).click();
    await picker.waitFor({state:'detached'});
   }
   await open();
   let old=null;
   if(height>width){
    // Free room without changing the orientation's other widgets.
    await board.locator('[data-board-card=vehicle] .theme-board-move').click();
    await toolbar.getByRole('button',{name:'إزالة الكارت'}).click();
    old=await board.locator('.theme-board-empty').count();assert.ok(old>0);
   }
   // Denied Android consent must leave the board unchanged and allow retry.
   await page.evaluate(()=>{window.rejectWidgetBind=true});
   await toolbar.getByRole('button',{name:'إضافة ويدجت'}).click();
   const denied=page.locator('.theme-board-picker');await denied.getByRole('button',{name:'ويدجتس التطبيقات'}).click();
   await denied.locator('summary').getByText('Spotify',{exact:false}).click();
   await denied.getByRole('button',{name:/Music player/}).click();
   await denied.getByRole('status').getByText(/الويدجت ما اتضافش/).waitFor();
   assert.equal(await page.locator('[data-android-widget]').count(),0);
   await page.keyboard.press('Escape');await denied.waitFor({state:'detached'});
   await page.evaluate(()=>{window.rejectWidgetBind=false});
   // Canceling an unsaved add releases its ID.
   await choose();
   await board.locator('[data-board-card=app-widget-1]').waitFor();
   assert.equal(await page.locator('[data-hosted-widget]').count(),0,'native content is not over the edit canvas');
   await page.keyboard.press('Escape');await board.waitFor({state:'detached'});
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('test-widget-ids')).length===0);
   await open();
   if(height>width){
    await board.locator('[data-board-card=vehicle] .theme-board-move').click();
    await toolbar.getByRole('button',{name:'إزالة الكارت'}).click();
   }
   await choose();
   await toolbar.getByRole('button',{name:'حفظ',exact:true}).click();
   await page.locator('[data-android-widget][data-hosted-widget]').waitFor();
   assert.equal(await page.locator('[data-android-widget]').getAttribute('data-android-widget'),'2');
   const bounds=await page.locator('[data-android-widget]').boundingBox();
   const latest=await page.evaluate(()=>widgetCalls.filter(x=>x[0]==='sync'&&x[1].length).at(-1)[1][0]);
   assert.ok(Math.abs(latest.left-bounds.x)<1&&Math.abs(latest.width-bounds.width)<1);
   await page.reload();await stationary();
   await page.locator('[data-android-widget][data-hosted-widget]').waitFor();
   await page.evaluate(()=>window.dispatchEvent(new Event('tabloh-cockpit-leaving')));
   await page.waitForFunction(()=>widgetCalls.filter(x=>x[0]==='sync').at(-1)?.[1].length===0);
   await page.reload();await stationary();
   await page.locator('[data-android-widget][data-hosted-widget]').waitFor();
   await open();
   await page.waitForFunction(()=>widgetCalls.filter(x=>x[0]==='sync').at(-1)?.[1].length===0);
   await board.locator('[data-board-card=app-widget-1] .theme-board-move').click();
   await toolbar.getByRole('button',{name:'إزالة الكارت'}).click();
   await toolbar.getByRole('button',{name:'حفظ',exact:true}).click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('test-widget-ids')).length===0);
   await page.goto(host+'/cockpit/index.html?mode=drive');await stationary();await page.locator('#cockpit').waitFor();
   assert.equal(await page.locator('[data-android-widget]').count(),0,'no AppWidget hosting in Drive Mode');
   await page.close();
   console.log('PASS mock host catalogue, preview placement, cancel, commit, reload, resize geometry, removal and Drive isolation '+width+'x'+height);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
