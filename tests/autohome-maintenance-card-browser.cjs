'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'..','assets',name),'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:640,height:240}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://maintenance.test/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:
   '<!doctype html><html lang="ar" dir="rtl"><style>body{background:#102130}#slot{width:340px;height:125px;background:#142636;border-radius:16px}'+read('autohome-maintenance-card.css')+'</style>'+
   '<body><article id="slot"></article><script>'+read('active-vehicle.js')+'</script><script>'+read('smart-maintenance.js')+'</script><script>'+read('autohome-maintenance-card.js')+'</script>'+
   '<script>const r=indexedDB.open("3alTablohDB",6);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("vehicles",{keyPath:"id"});d.createObjectStore("settings",{keyPath:"id"});d.createObjectStore("maintenanceEntries",{keyPath:"id"}).createIndex("vehicleId","vehicleId")};r.onsuccess=()=>{const d=r.result,tx=d.transaction(["maintenanceEntries","vehicles","settings"],"readwrite");tx.objectStore("vehicles").put({id:"a",make:"كيا",model:"سبورتاج",currentOdometer:14000});tx.objectStore("vehicles").put({id:"b",make:"Toyota",model:"Yaris",currentOdometer:7000});tx.objectStore("settings").put({id:"activeVehicleId",value:"a"});tx.objectStore("maintenanceEntries").put({id:"a1",vehicleId:"a",status:"planned",type:"زيت المحرك",nextDueOdometer:14450});tx.objectStore("maintenanceEntries").put({id:"b1",vehicleId:"b",status:"planned",type:"Oil filter",nextDueOdometer:6500});tx.oncomplete=()=>{d.close();window.dispose=TablohAutoHomeCards.maintenance(document.querySelector("#slot"));}};</script></body>'
  }));
  await page.goto('https://maintenance.test/');
  const slot=page.locator('#slot');
  await slot.getByRole('button',{name:/زيت المحرك/}).waitFor();
  assert.equal(await slot.locator('.autohome-maint-due').textContent(),'باقي ٤٥٠ كم');
  for(const [w,h] of [[340,125],[140,140],[245,66]]){
   await slot.evaluate((el,{w,h})=>{el.style.width=w+'px';el.style.height=h+'px'},{w,h});
   const fit=await slot.evaluate(el=>el.scrollHeight<=el.clientHeight&&el.scrollWidth<=el.clientWidth);
   assert.ok(fit,'card must fit '+w+'x'+h);
  }
  await slot.locator('button').click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('heading',{name:'زيت المحرك'}).waitFor();
  await dialog.getByRole('link',{name:'فتح ورشة الصيانات'}).waitFor();
  assert.equal(await dialog.getByRole('button').count(),1);
  await dialog.getByRole('button',{name:'رجوع'}).click();
  await page.evaluate(async()=>{const api=TablohActiveVehicle,d=await api.open();try{await api.select(d,'b')}finally{d.close()}});
  await slot.getByRole('button',{name:/Oil filter/}).waitFor();
  assert.equal(await slot.getAttribute('data-maintenance-overdue'),'true');
  await page.evaluate(()=>window.dispose());
  assert.equal(await page.locator('.autohome-maint-detail').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS maintenance card: actual IndexedDB, active selection, three sizes and safe details.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
