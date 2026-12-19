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
   const speed=page.locator('[data-home-board-extra=speed]');
   const pick=async id=>{await studio.locator('[data-value="'+id+'"]').click();assert.equal(await speed.getAttribute('data-circuit-gauge'),id)};
   const openGauges=async()=>{await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}})));await page.locator('.appearance-hub [data-appearance-entry=customize]').click();await studio.locator('.live-category').selectOption('gauge')};
   await openGauges();
   assert.equal(await speed.getAttribute('data-circuit-gauge'),null);
   await pick('analog');
   await speed.locator('.approved-speedometer[data-face=pro-classic]').waitFor({state:'visible'});
   await pick('linear');
   await speed.locator('.circuit-speed-linear').waitFor({state:'visible'});
   assert.equal(await speed.locator('.approved-speedometer').count(),0);
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'none'}})));
   assert.equal(await speed.locator('strong').textContent(),'—');
   await studio.getByRole('button',{name:'إلغاء',exact:true}).click();
   await studio.waitFor({state:'hidden'});
   assert.equal(await speed.getAttribute('data-circuit-gauge'),null);
   await openGauges();
   await pick('analog');
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();
   await speed.locator('.approved-speedometer[data-face=pro-classic]').waitFor({state:'visible'});
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'gps',kmh:84}})));
   assert.match(await speed.locator('strong').textContent(),/^(84|٨٤)$/);
   assert.equal(await speed.locator('.approved-speedometer').getAttribute('data-available'),'true');
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'none',kmh:0}})));
   assert.equal(await speed.locator('.approved-speedometer').getAttribute('data-available'),'false');
   console.log('PASS live gauge selection, cancel, save, reload, and trusted speed: '+width+'x'+height);
   const weather=page.locator('[data-reference-card=weather]');
   await weather.locator('.ah-weather-now').waitFor();
   await stationary();
   const touch=await page.context().newCDPSession(page);
   const blank=await page.locator('#cockpit>.auto-stage').evaluate(stage=>{
    const r=stage.getBoundingClientRect();
    for(let y=Math.ceil(r.top)+10;y<r.bottom-10;y+=8)for(let x=Math.ceil(r.left)+10;x<r.right-10;x+=8){
     if(document.elementFromPoint(x,y)===stage)return {x,y};
    }
    return null;
   });
   assert.ok(blank,'a Circuit background area is free for the Home-style long press');
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[blank]});
   await page.locator('.theme-board-layer').waitFor({state:'visible'});
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await touch.detach();
   const board=page.locator('.theme-board-layer'),weatherBox=board.locator('[data-board-card=weather]');
   const tripBox=board.locator('[data-board-card=trip]');
   // The default Circuit board has free grid area but no predefined plus slots.
   // The global picker must still be able to place a widget there.
   const add=page.locator('.theme-board-toolbar').getByRole('button',{name:'إضافة ويدجت'});
   const picker=page.locator('.theme-board-picker');
   if(height>width){
    // Portrait starts completely full. The picker must not overlap a card,
    // and shrinking the vehicle unlocks Add without creating a preset slot.
    await add.click();assert.equal(await picker.locator('[data-widget-id=clock]').isEnabled(),false);
    await page.keyboard.press('Escape');await picker.waitFor({state:'detached'});
    const vehicle=board.locator('[data-board-card=vehicle]');
    await vehicle.locator('.theme-board-move').click();
    const bounds=await vehicle.boundingBox(),grip=await vehicle.locator('[data-board-handle=s]').boundingBox();
    await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await page.mouse.down();
    await page.mouse.move(grip.x+grip.width/2,bounds.y+2,{steps:12});await page.mouse.up();
    assert.ok((await vehicle.boundingBox()).height<bounds.height);
   }
   await add.click();await picker.locator('[data-widget-id=clock]').click();
   await board.locator('[data-board-card=clock]').waitFor({state:'visible'});
   const undo=page.locator('.theme-board-toolbar').getByRole('button',{name:'تراجع',exact:true});
   await undo.click();await board.locator('[data-board-card=clock]').waitFor({state:'hidden'});
   if(height>width)await undo.click();
   await weatherBox.locator('button.theme-board-move').click();
   const initial=await weatherBox.boundingBox();
   const handle=await weatherBox.locator('[data-board-handle=s]').boundingBox();
   await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);
   await page.mouse.down();await page.mouse.move(handle.x+handle.width/2,initial.y+2,{steps:10});await page.mouse.up();
   assert.ok((await weatherBox.boundingBox()).height<initial.height,'overshooting resize keeps a valid smaller tile');
   if(width>height)await page.locator("[data-reference-card=weather][data-theme-board-density=tiny]").waitFor();
   assert.ok(await weather.evaluate(card=>{
    const bounds=card.getBoundingClientRect(),node=card.querySelector('.ah-weather-now');
    const range=document.createRange();range.selectNodeContents(node);const number=range.getBoundingClientRect();
    return number.height>0&&number.top>=bounds.top&&number.bottom<=bounds.bottom&&number.left>=bounds.left&&number.right<=bounds.right
   }),'temperature stays fully inside after resizing');
   await page.locator('.theme-board-toolbar').getByRole('button',{name:'تراجع',exact:true}).click();
   const restored=await weatherBox.boundingBox(),trip=await tripBox.boundingBox();
   assert.ok(Math.abs(restored.height-initial.height)<2);
   await page.mouse.move(restored.x+restored.width/2,restored.y+restored.height/2);
   await page.mouse.down();await page.mouse.move(trip.x+trip.width/2,trip.y+trip.height/2,{steps:14});await page.mouse.up();
   assert.ok(Math.abs((await weatherBox.boundingBox()).x-trip.x)<3,'drop on another card swaps slots');
   await page.locator('.theme-board-toolbar').getByRole('button',{name:'حفظ',exact:true}).click();
   await board.waitFor({state:'detached'});
   await page.reload();await weather.waitFor();
   assert.ok((await weather.boundingBox()).x>width*.45,'swapped weather position is saved');
   console.log('PASS resize limits, weather readability, undo, swap and save: '+width+'x'+height);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});

