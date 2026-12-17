'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(bytes)}
  catch{res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const [theme,lang,width,height] of [['light','ar',390,844],['dark','en',320,740],['dark','ar',780,392]]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'allow',reducedMotion:'reduce'});
   page.setDefaultTimeout(11000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({theme,lang})=>{localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');
   await page.locator('.onboarding-v05').waitFor();
   const photo=await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{
     const db=q.result,tx=db.transaction(['vehicles','settings'],'readwrite'),stamp=new Date().toISOString();
     const c=document.createElement('canvas');c.width=c.height=8;const ctx=c.getContext('2d');ctx.fillStyle='#3aac63';ctx.fillRect(0,0,8,8);
     const photo=c.toDataURL('image/png');
     const v=tx.objectStore('vehicles'),settings=tx.objectStore('settings');
     const defaults={preferredFuel:'بنزين 92',createdAt:stamp,updatedAt:stamp,vehicleKind:'car'};
     v.put({...defaults,id:'exact',status:'active',make:'Chevrolet',model:'Lanos',year:2019,currentOdometer:100,garajShape:'sedan',garajColor:'#9aa0a6'});
     v.put({...defaults,id:'no-match',status:'inactive',make:'IM Motors',model:'IM6',year:2026,currentOdometer:700});
     v.put({...defaults,id:'personal',status:'inactive',make:'Chevrolet',model:'Lanos',year:2019,currentOdometer:300,photoData:photo});
     for(const [id,value] of [['activeVehicleId','exact'],['uiIntroVersion',version],['localProfile',{name:'Fixture',mode:'local'}]])settings.put({id,value,updatedAt:stamp});
     localStorage.setItem('tabloh:garage:3d:'+JSON.stringify(['no-match','car','im motors','im6']),'mint-sedan-v1');
     tx.oncomplete=()=>{db.close();resolve(photo)};tx.onerror=()=>reject(tx.error);
    };
   }),require('../package.json').version);
   await page.goto(origin+'/index.html#/cars');
   const cards=page.locator('.tabloh-garage-bay'),card=id=>cards.filter({has:page.locator('[data-view="'+id+'"]')});
   await cards.first().waitFor();assert.equal(await cards.count(),3);
   assert.equal(await cards.locator('[data-garage-model],canvas[data-original-art]').count(),0);
   assert.equal(await cards.getByRole('button',{name:/CarMate|MyCar Pro|Mint|الصورة الأصلية/}).count(),0);
   const exact=card('exact'),missing=card('no-match'),personal=card('personal');
   await exact.locator('img[data-original-artwork=chevrolet-lanos-t150-eg2019]').waitFor();
   assert.equal(await exact.locator('img[data-original-artwork]').getAttribute('title'),'Chevrolet Lanos 2019');
   assert.equal(await exact.locator('.gj-vehicle-render small').count(),1);
   assert.equal(await exact.locator('.gj-vehicle-render small').isVisible(),false);
   await missing.locator('.garage-photo-placeholder').waitFor();
   assert.equal(await missing.locator('.garage-photo-slot img').isVisible(),false);
   assert.equal(await missing.locator('.garage-photo-slot img').getAttribute('src'),null);
   assert.ok((await missing.locator('[data-garage-photo]').boundingBox()).height>=44);
   assert.equal(await personal.locator('.list-photo').evaluate(el=>el.style.backgroundImage.includes('data:image/png')),true);
   assert.equal(await personal.locator('img[data-original-artwork],[data-garage-photo]').count(),0);
   await missing.locator('[data-garage-photo]').click();await page.locator('#vehicleSheetForm #vehiclePhotoInput').waitFor({state:'attached'});await page.locator('.bottom-sheet .sheet-close').click();
   await missing.locator('[data-activate]').click();await missing.locator('.pg7-vehicle-state').getByText(lang==='ar'?'المركبة الحالية':'Current vehicle',{exact:true}).waitFor();
   await missing.locator('[data-view]').click();await page.waitForURL(/#\/cars\/no-match$/);
   await page.locator('nav [data-nav=cars]').click();await cards.first().waitFor();
   assert.equal(await page.evaluate(()=>localStorage.getItem('tabloh:garage:3d:'+JSON.stringify(['no-match','car','im motors','im6']))),'mint-sedan-v1','existing preference retained, not recreated or deleted');
   const saved=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result,r=db.transaction('vehicles').objectStore('vehicles').get('personal');r.onsuccess=()=>{db.close();resolve(r.result.photoData)}};
   }));
   assert.equal(saved,photo);assert.deepEqual(errors,[]);
   await page.close();console.log(`PASS ${lang} ${theme} ${width}×${height}: one correct vehicle picture, no demo buttons, personal image and saved 3D link preserved, View/Edit/Activate work.`);
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
