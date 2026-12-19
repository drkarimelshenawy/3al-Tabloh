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
  for(const [locale,width,height] of [['ar',1024,550],['ar',1280,592],['en',390,844],['ar',640,320]]){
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
   assert.equal(await page.locator('body').getAttribute('data-p7-theme'),'circuit');
   const stage=page.locator('#cockpit>.auto-stage'),vehicle=stage.locator(':scope > .auto-vehicle');
   await vehicle.locator('.garage-photo').waitFor();
   const pixels=await vehicle.locator('.garage-photo').evaluate(n=>n.naturalWidth);
   assert.ok(pixels>10,'decoded built-in Garage photo');
   assert.equal(await vehicle.locator('.appearance-vehicle-art').count(),0);
   assert.equal(await vehicle.locator('.pro-reference-vehicle-art').isVisible(),false);
   assert.ok(await page.locator('#cockpit').evaluate(n=>getComputedStyle(n).backgroundImage.includes('circuit-dusk.webp')));
   const speed=stage.locator('[data-home-board-extra=speed]');
   await speed.waitFor();await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{}})));assert.equal(await speed.locator('strong').textContent(),'—');
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:84,source:'gps'}})));
   assert.match(await speed.locator('strong').textContent(),/^(84|٨٤)$/);
   assert.equal(await stage.locator('[data-home-board-extra=trip]').isVisible(),true);
   assert.equal(await stage.locator('.pro-home-open-map').isVisible(),false);
   for(const id of ['apps','music','phone','map'])await page.locator('#unifiedAppDock [data-chrome-action='+id+']').waitFor();
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'running',statistics:false,distanceM:999}})));
   assert.equal(await stage.locator('.circuit-trip-distance').isVisible(),false);
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'running',statistics:true,distanceM:4200}})));
   assert.equal(await stage.locator('.circuit-trip-distance').isVisible(),true);
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'idle'}})));
   await page.waitForTimeout(100);
   const bounds=await stage.evaluate(s=>{
    const cs=s.getBoundingClientRect();
    const nodes=[s.querySelector('.auto-vehicle'),s.querySelector('[data-reference-card=weather]'),s.querySelector('[data-home-board-extra=speed]'),s.querySelector('[data-home-board-extra=trip]'),s.querySelector('.auto-media'),...[...s.querySelectorAll('.auto-nav,.pro-home-open-map')].filter(n=>n.getClientRects().length)];
    return {stage:{width:cs.width,height:cs.height},doc:{w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight},vw:innerWidth,vh:innerHeight,nodes:nodes.map(n=>{const r=n.getBoundingClientRect();return [n.className,r.left,r.top,r.right,r.bottom,r.width,r.height,(r.left>=cs.left-2&&r.top>=cs.top-2&&r.right<=cs.right+2&&r.bottom<=cs.bottom+2),getComputedStyle(n).gridArea]})};
   });
   console.log('PASS AutoHome: theme picker, Garage, speed, trip privacy and layout',locale,width,height);
   assert.ok(bounds.nodes.every(n=>n[5]>0&&n[6]>0&&n[7]),JSON.stringify(bounds));
   assert.ok(bounds.doc.w<=width+1&&bounds.doc.h<=height+1,JSON.stringify(bounds));
   if(width>=1024){
    const design=await stage.evaluate(node=>{
     const rect=sel=>{const r=(node.querySelector(sel)||document.querySelector(sel)).getBoundingClientRect();
      return {x:r.x/innerWidth,y:r.y/innerHeight,w:r.width/innerWidth,h:r.height/innerHeight,mid:(r.left+r.width/2)/innerWidth,b:r.bottom/innerHeight}};
     return {weather:rect('[data-reference-card=weather]'),trip:rect('[data-home-board-extra=trip]'),
      speed:rect('[data-home-board-extra=speed]'),car:rect('.auto-vehicle'),media:rect('.auto-media'),dock:rect('#unifiedAppDock')};
    });
    const within=(v,min,max)=>v>=min&&v<=max;
    assert.ok(within(design.weather.x,.02,.045)&&within(design.weather.w,.19,.23),JSON.stringify(design));
    assert.ok(within(design.trip.x,.74,.79)&&within(design.trip.w,.19,.23),JSON.stringify(design));
    assert.ok(within(design.weather.y,.246,.31)&&Math.abs(design.weather.y-design.trip.y)<.012&&Math.abs(design.weather.b-design.trip.b)<.012,JSON.stringify(design));
    assert.ok(Math.abs(design.speed.mid-.5)<.012&&Math.abs(design.car.mid-.5)<.012&&Math.abs(design.media.mid-.5)<.012,JSON.stringify(design));
    assert.ok(within(design.media.w,.37,.46)&&within(design.media.y,.60,.68)&&design.media.b<design.dock.y,JSON.stringify(design));
   }

   if(process.env.TABLOH_CIRCUIT_SCREENSHOTS){
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'running',statistics:true,distanceM:32000}})));
    await page.screenshot({path:process.env.TABLOH_CIRCUIT_SCREENSHOTS+'/circuit-'+width+'.png'});
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'idle'}})));
   }
   const previousPhoto=await vehicle.locator('.garage-photo').getAttribute('src');
   await vehicle.locator('select[data-active-vehicle]').selectOption('blue');
   await vehicle.locator('[data-auto-action=vehicle][data-vehicle-id=blue]').waitFor();
   await page.waitForFunction(old=>{const img=document.querySelector('.auto-vehicle .garage-photo');return img?.naturalWidth>10&&img.getAttribute('src')!==old;},previousPhoto);
   assert.equal(await vehicle.locator('select[data-active-vehicle]').inputValue(),'blue');
   if(width===1024){
    await stationary();await page.locator('#unifiedStatusBar [data-chrome-action=edit]').click();
    const board=page.locator('.theme-board-layer');await board.waitFor();
    for(const id of ['vehicle','weather','speed','trip','media'])await board.locator('[data-board-card='+id+']').waitFor();
    await board.locator('[data-board-card=vehicle] .theme-board-move').click();
    assert.equal(await page.locator('.theme-board-toolbar button', {hasText:'تراجع'}).isVisible(),true);
    await page.locator('.theme-board-toolbar').getByRole('button',{name:'حفظ',exact:true}).click();
    await board.waitFor({state:'hidden'});
   }
   if(width!==640){
    // AutoHome and Drive choose the same identity independently.
    await page.goto(host+'/cockpit/index.html?mode=drive&appearance=1');
    await stationary();
    assert.notEqual(await page.locator('body').getAttribute('data-p7-theme'),'circuit');
    await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
    await studio.locator('[data-value=circuit]').click();
    await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
    await page.reload();await stationary();
    const driveStage=page.locator('.auto-stage[data-drive-theme-board]');
    await driveStage.waitFor();await driveStage.locator(':scope>.auto-vehicle .garage-photo').waitFor();
    const maps=driveStage.locator(':scope>.auto-nav'),cluster=driveStage.locator(':scope>.auto-cluster');
    const baseArea=await maps.evaluate(n=>getComputedStyle(n).gridArea);
    const nav=(phase)=>page.evaluate(({phase,locale})=>{
     dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase,turnDirection:'right',instruction:locale==='ar'?'لف يمين':'Turn right',distanceLabel:'300 m',tripLabel:'Arrival 7:12 PM',points:[{lat:31.04,lon:30.47},{lat:31.041,lon:30.472}]}}));
    },{phase,locale});
    await nav('guidance');
    await driveStage.locator('.drive-next-turn').waitFor();
    await cluster.locator('svg.circuit-ring').waitFor();
    assert.ok(await driveStage.evaluate(n=>n.hasAttribute('data-theme-board-guidance')));
    assert.equal(await driveStage.locator(':scope>.auto-vehicle').isVisible(),false);
    assert.equal(await page.locator('#unifiedAppDock').isVisible(),false);
    for(const phase of ['waiting','rerouting','guidance']){
     await nav(phase);
     assert.equal(await driveStage.locator(':scope>.auto-vehicle').isVisible(),false);
     assert.equal(await maps.isVisible(),true);assert.equal(await cluster.isVisible(),true);
    }
    await driveStage.locator('.drive-next-turn').waitFor();
    await driveStage.locator('.drive-map-end-trip').first().waitFor();
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:84,timestamp:Date.now()}})));
    await page.waitForFunction(()=>Number(document.querySelector('.circuit-ring-fill')?.getAttribute('stroke-dashoffset'))<100);
    const layout=await driveStage.evaluate((s,wide)=>{
     const sr=s.getBoundingClientRect(),m=s.querySelector('.auto-nav').getBoundingClientRect(),g=s.querySelector('.auto-cluster').getBoundingClientRect(),cue=s.querySelector('.drive-next-turn').getBoundingClientRect(),button=s.querySelector('.drive-map-end-trip').getBoundingClientRect();
     const surface=s.querySelector('.nav-compass > :is(.cockpit-v4-map,.tabloh-vector-trial,svg.drive-route-line)');
     const graph=surface?.getBoundingClientRect();
     return {map:wide?m.width/sr.width:m.height/sr.height,maps:m.top>=sr.top-2&&m.bottom<=sr.bottom+2,cluster:g.width>0&&g.height>0, cue:cue.top>=m.top&&cue.bottom<=m.bottom+2,stop:button.bottom<cue.top,graph:!graph||graph.height===0||graph.bottom<=cue.top+3,debug:{m:m.toJSON(),cue:cue.toJSON(),button:button.toJSON(),graph:graph?.toJSON(),surface:surface?.getAttribute('class'),stopParent:s.querySelector('.drive-map-end-trip')?.parentElement.className,position:getComputedStyle(s.querySelector('.nav-compass')).position}};
    },width>height);
    if(process.env.TABLOH_CIRCUIT_SCREENSHOTS)await page.screenshot({path:process.env.TABLOH_CIRCUIT_SCREENSHOTS+'/circuit-drive-'+width+'.png'});
    assert.ok(layout.map>=.63&&layout.maps&&layout.cluster&&layout.cue&&layout.stop&&layout.graph,JSON.stringify(layout));
    if(width>=1024){
     const guide=await driveStage.evaluate(n=>{
      const rect=s=>n.querySelector(s).getBoundingClientRect();
      const map=rect('.auto-nav'),dock=rect('.drive-next-turn'),eta=rect('.drive-next-turn-trip'),instruction=rect('.drive-next-turn-words'),arrow=rect('.drive-next-turn>svg');
      return {mapStart:map.x/innerWidth, cueHeight:dock.height/innerHeight, etaLeft:eta.right<instruction.right&&eta.left<instruction.left,arrowRight:arrow.left>=instruction.right-2};
     });
     assert.ok(guide.mapStart>=.28&&guide.mapStart<=.32&&guide.cueHeight>=.125&&guide.cueHeight<=.165&&guide.etaLeft&&guide.arrowRight,JSON.stringify(guide));
    }

    await nav('idle');
    await driveStage.locator(':scope>.auto-vehicle .garage-photo').waitFor();
    assert.equal(await maps.evaluate(n=>getComputedStyle(n).gridArea),baseArea);
    console.log('PASS Drive: Garage, waiting/rerouting/guidance, clear cue and stop, parked frame restoration',locale,width,height);
   }
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
