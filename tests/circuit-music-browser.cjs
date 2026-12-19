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
  for(const [locale,width,height] of [['ar',1024,550],['ar',390,844],['en',1280,592]]){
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

   const media=page.locator('#cockpit>.auto-stage>.auto-media');
   const idle=media.locator('.circuit-choose-music');
   await idle.waitFor({state:'visible'});
   assert.equal(await idle.textContent(),locale==='ar'?'اختار موسيقى':'Choose music');
   assert.equal(await media.locator('#autoTrack').isVisible(),false);
   assert.equal(await media.locator('#autoPlayback').isVisible(),false);
   const play=media.locator('[data-auto-action=play]');
   const prev=media.locator('.precision-media-previous'),next=media.locator('.precision-media-next');
   const geometry=await play.evaluate(button=>{
    const r=button.getBoundingClientRect(),parent=button.closest('.auto-media').getBoundingClientRect();
    return {w:r.width,h:r.height,circle:getComputedStyle(button).borderTopLeftRadius,left:r.left,parentLeft:parent.left,bottom:r.bottom,parentBottom:parent.bottom};
   });
   assert.equal(geometry.circle,'50%');
   assert.ok(Math.abs(geometry.w-geometry.h)<1&&geometry.w>=26&&geometry.left>=geometry.parentLeft&&geometry.bottom<=geometry.parentBottom+1,JSON.stringify(geometry));
   if((await media.boundingBox()).width>185){
    assert.ok(await prev.isVisible()&&await next.isVisible());
    assert.ok(await prev.isDisabled()&&await next.isDisabled());
    assert.ok((await prev.boundingBox()).x<geometry.left&&(await next.boundingBox()).x>geometry.left);
   }
   await idle.click();
   const dialog=page.locator('.smart-media-dialog');
   await dialog.waitFor({state:'visible'});
   await page.keyboard.press('Escape');
   await dialog.waitFor({state:'hidden'});
   const wave=Buffer.alloc(16044);
   wave.write('RIFF',0);wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);wave.writeUInt32LE(8000,24);wave.writeUInt32LE(16000,28);wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(wave.length-44,40);
   await page.locator('#mediaLocalFile').setInputFiles({name:'Circuit test.wav',mimeType:'audio/wav',buffer:wave});
   const track=media.locator('#autoTrack');await track.waitFor({state:'visible'});
   assert.match(await track.textContent(),/Circuit test/);
   assert.equal(await idle.isVisible(),false);
   console.log('PASS Circuit idle/picker/current track and round transport: '+width+'x'+height+' '+locale);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
