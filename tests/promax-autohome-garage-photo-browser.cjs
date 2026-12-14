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
  const wide=process.env.TABLOH_GARAGE_WIDE==='1';
  const homeTheme=process.env.TABLOH_TEST_GARAGE_CARMATE_THEME||'cm-app-carmate';
  const referenceHome=['cm-ocean','cm-pitlane','cm-stone'].includes(homeTheme);
  assert.ok(referenceHome||homeTheme==='cm-app-carmate');
  const page=await browser.newPage({viewport:wide?{width:810,height:398}:{width:541,height:902},reducedMotion:'reduce',serviceWorkers:'block'});
  const origin='http://127.0.0.1:'+server.address().port;
  let simulateBadLogo=false;
  await page.route('**/*',r=>{
   const url=r.request().url();
   if(!url.startsWith(origin+'/'))return r.abort();
   if(simulateBadLogo&&url.endsWith('/assets/garaj/Brand-Logos/toyota.png'))return r.fulfill({status:404});
   return r.continue();
  });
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
    vs.put({id:'fixture-b',make:'Fixture',model:'Broken',vehicleKind:'motorcycle',status:'inactive',photoData:'data:image/png;base64,YWJj'});
    vs.put({id:'fixture-c',make:'Fixture',model:'Scooter',vehicleKind:'scooter_electric',status:'inactive'});
    vs.put({id:'fixture-d',make:'Fixture',model:'No Photo',vehicleKind:'car',status:'inactive'});
    vs.put({id:'logo-aliased',make:'K G Mobility',model:'Korando',status:'inactive'});
    vs.put({id:'logo-broken',make:'Toyota',model:'Local fallback',status:'inactive'});
    vs.put({id:'logo-unknown',make:'Brand Without Logo',model:'Test',status:'inactive'});
    tx.objectStore('settings').put({id:'activeVehicleId',value:'fixture-a'});
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
   });store.close();
  });
  await page.addInitScript(homeTheme=>{
   localStorage.setItem('3at-lang','en');localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
   localStorage.setItem('3al-tabloh:cockpit:guide:v1:drive','done');
   localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{autohome:{version:1,surface:'autohome',theme:homeTheme,layout:'carmate',display:'dark-blue'},drive:{version:1,surface:'drive',theme:'future',layout:'digital',display:'dark-blue'}}}));
  },homeTheme);
  await page.goto(origin+'/cockpit/index.html?mode=autohome');page.setDefaultTimeout(5000);
  const card=page.locator('.auto-vehicle');
  const prior=card.locator('.garage-photo');
  await prior.waitFor();assert.equal(await prior.evaluate(i=>i.naturalWidth),8);
  const sideArt=card.locator('.pro-reference-vehicle-art');
  assert.equal(await sideArt.isVisible(),false,'user photo takes priority in AutoHome');

  await card.locator('select[data-active-vehicle]').selectOption('fixture-b');
  await card.locator('[data-auto-action=vehicle][data-vehicle-id=fixture-b]').waitFor();
  assert.equal(await prior.count(),0,'prior vehicle photo must disappear before newly selected photo can load');
  const motorcycle=card.locator('.vehicle-fallback[data-vehicle-art=motorcycle] svg');
  await motorcycle.waitFor();
  const bikeBox=await motorcycle.boundingBox();assert.ok(bikeBox?.width>0&&bikeBox.height>0);
  const motorcyclePath=await motorcycle.locator('path').first().getAttribute('d');
  await card.locator('select[data-active-vehicle]').selectOption('fixture-c');
  const scooter=card.locator('.vehicle-fallback[data-vehicle-art=scooter] svg');
  await scooter.waitFor();
  assert.notEqual(await scooter.locator('path').first().getAttribute('d'),motorcyclePath);
  assert.equal(await prior.count(),0);
  assert.equal(await sideArt.isVisible(),false,'the side car must not replace a scooter');
  await card.locator('select[data-active-vehicle]').selectOption('fixture-d');
  await card.locator('[data-auto-action=vehicle][data-vehicle-id=fixture-d]').waitFor();
  if(referenceHome){
   await sideArt.waitFor();
   const box=await sideArt.boundingBox();
   assert.ok(box&&box.width>=40&&box.height>0&&box.height<=65,'the reference art fits its own tile');
   assert.match(await sideArt.evaluate(el=>getComputedStyle(el).backgroundImage),/drive-generic-side\.svg/);
  }else assert.equal(await sideArt.isVisible(),false,'other CarMate themes keep their own original art');
  await card.locator('select[data-active-vehicle]').selectOption('fixture-a');
  await prior.waitFor();assert.equal(await prior.evaluate(i=>i.naturalWidth),8);
  assert.equal(await sideArt.isVisible(),false,'restored Garage photo replaces the generic art');
  console.log('PASS Garage photo ownership, distinct two-wheeler fallbacks and correct photo restoration');
  await card.locator('select[data-active-vehicle]').selectOption('logo-aliased');
  await page.waitForFunction(()=>document.querySelector('.auto-brand-logo')?.complete&&document.querySelector('.auto-brand-logo')?.naturalWidth>0,undefined,{timeout:3500});
  assert.match(await card.locator('.auto-brand-logo').getAttribute('src'),/ssangyong\.png$/);
  await card.locator('select[data-active-vehicle]').selectOption('logo-unknown');
  await page.waitForFunction(()=>document.querySelector('.auto-vehicle [data-vehicle-id=logo-unknown]'));
  assert.equal(await card.locator('.auto-brand-logo').count(),0);
  simulateBadLogo=true;
  await card.locator('select[data-active-vehicle]').selectOption('logo-broken');
  const atlas=card.locator('.auto-brand-logo.has-brand-logo');
  await atlas.waitFor();
  assert.equal(await atlas.getAttribute('aria-label'),'Toyota');
  assert.match(await atlas.evaluate(el=>getComputedStyle(el).backgroundImage),/brand-atlas\.webp/);
  simulateBadLogo=false;
  const catalogue=await page.evaluate(async()=>{
   const names=[...new Set(TablohGarajData.brands.map(b=>TablohGarajCore.brandLogoFile(b)).filter(Boolean))];
   for(const name of names){
    const img=new Image();img.src='../'+name;await img.decode();
    if(!img.naturalWidth||!img.naturalHeight)throw Error('Local logo missing '+name);
   }
   return names.length;
  });
  assert.equal(catalogue,142);
  console.log('PASS alternate manufacturer spelling, image fallback and 142 offline logo files');
  await card.locator('select[data-active-vehicle]').selectOption('fixture-a');
  await card.locator('[data-auto-action=vehicle][data-vehicle-id=fixture-a]').waitFor();
  await page.waitForFunction(()=>document.querySelector('.auto-vehicle .garage-photo')?.naturalWidth===8);
  await page.goto(origin+'/cockpit/index.html?mode=drive');
  const drive=page.locator('.auto-stage[data-pro-reference-vehicle] > .auto-vehicle');
  const photo=drive.locator('.garage-photo'),button=drive.locator('[data-auto-action=vehicle]');
  await photo.waitFor();
  assert.equal(await button.getAttribute('data-vehicle-id'),'fixture-a');
  assert.equal(await photo.evaluate(x=>x.naturalWidth),8);
  await drive.locator('select[data-active-vehicle]').selectOption('fixture-b');
  await drive.locator('[data-auto-action=vehicle][data-vehicle-id=fixture-b]').waitFor();
  assert.equal(await photo.count(),0,'Drive never puts the earlier vehicle photo next to the new selection');
  const art=drive.locator('.pro-reference-vehicle-art');
  assert.equal(await art.isVisible(),false,'the generic car cannot replace another vehicle kind');
  await drive.locator('select[data-active-vehicle]').selectOption('fixture-d');
  await drive.locator('[data-auto-action=vehicle][data-vehicle-id=fixture-d]').waitFor();
  await art.waitFor();
  assert.match(await art.evaluate(n=>getComputedStyle(n).backgroundImage),/drive-generic-side\.svg/);
  assert.equal(await art.evaluate(async n=>{
   const url=getComputedStyle(n).backgroundImage.slice(5,-2);
   const image=new Image();image.src=url;await image.decode();return image.naturalWidth>0;
  }),true);
  await drive.locator('select[data-active-vehicle]').selectOption('fixture-a');
  await photo.waitFor();
  assert.equal(await art.isVisible(),false,'the real Garage photo takes priority over the reference art');
  await drive.locator('select[data-active-vehicle]').selectOption('logo-aliased');
  await page.waitForFunction(()=>document.querySelector('.auto-brand-logo')?.complete&&document.querySelector('.auto-brand-logo')?.naturalWidth>0);
  assert.match(await drive.locator('.auto-brand-logo').getAttribute('src'),/ssangyong\.png$/);
  console.log('PASS Drive reference band uses the real selected Garage vehicle and clears stale artwork');

 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
