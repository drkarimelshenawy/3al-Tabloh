'use strict';
const {chromium}=require('playwright'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const reqpath=new URL(req.url,'http://local').pathname;
  if(reqpath==='/seed'){res.setHeader('Content-Type','text/html');return res.end('<html lang=en></html>');}
  const f=path.resolve(root,'.'+reqpath);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:541,height:902},reducedMotion:'reduce',serviceWorkers:'block'});
  const origin='http://127.0.0.1:'+server.address().port;
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.goto(origin+'/seed');
  await page.evaluate(async()=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=8;
   const g=canvas.getContext('2d');g.fillStyle='red';g.fillRect(0,0,8,8);
   const pic=canvas.toDataURL();
   const store=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('3alTablohDB',1);
    req.onupgradeneeded=()=>{req.result.createObjectStore('vehicles',{keyPath:'id'});req.result.createObjectStore('settings',{keyPath:'id'});};
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
   });
   await new Promise((resolve,reject)=>{
    const tx=store.transaction(['vehicles','settings'],'readwrite');const vs=tx.objectStore('vehicles');
    vs.put({id:'fixture-a',make:'Fixture',model:'Red',status:'active',photoData:pic});
    vs.put({id:'fixture-b',make:'Fixture',model:'Broken',status:'inactive',photoData:'data:image/png;base64,YWJj'});
    tx.objectStore('settings').put({id:'activeVehicleId',value:'fixture-a'});
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
   });store.close();
  });
  await page.addInitScript(()=>{
   localStorage.setItem('3at-lang','en');localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
   localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{autohome:{surface:'autohome',theme:'cm-app-carmate',layout:'carmate',display:'dark-blue'}}}));
  });
  await page.goto(origin+'/cockpit/index.html?mode=autohome');page.setDefaultTimeout(5000);
  const card=page.locator('.auto-vehicle');
  const prior=card.locator('.garage-photo');
  await prior.waitFor();assert.equal(await prior.evaluate(i=>i.naturalWidth),8);
  await card.locator('select[data-active-vehicle]').selectOption('fixture-b');
  await card.locator('[data-auto-action=vehicle][data-vehicle-id=fixture-b]').waitFor();
  assert.equal(await prior.count(),0,'prior vehicle photo must disappear before newly selected photo can load');
  assert.equal(await card.locator('.vehicle-fallback').count(),1);
  await card.locator('select[data-active-vehicle]').selectOption('fixture-a');
  await prior.waitFor();assert.equal(await prior.evaluate(i=>i.naturalWidth),8);
  console.log('PASS switched vehicle drops stale Garage photo and restores the correct valid photo');
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
