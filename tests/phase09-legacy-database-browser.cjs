'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/fixture')return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Legacy database fixture</title>');
 const f=path.resolve(root,'.'+pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const content=await fs.readFile(f);res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(content)}
 catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const version of [5,6]){
   const page=await browser.newPage({serviceWorkers:'block'});page.setDefaultTimeout(10000);
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.goto(origin+'/fixture');
   await page.evaluate(async version=>{
    const q=indexedDB.open('3alTablohDB',version);
    const names=['vehicles','odometerReadings','fuelEntries','maintenanceEntries','expenseEntries','documents','incidents','settings'];
    const db=await new Promise((resolve,reject)=>{
     q.onupgradeneeded=()=>{for(const n of names)if(n!=='incidents'||version===6)q.result.createObjectStore(n,{keyPath:'id'})};
     q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
    });
    const tx=db.transaction(['vehicles','odometerReadings','documents','settings'],'readwrite');
    const end=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)});
    const at='2026-01-01T00:00:00Z';
    for(const [id,status,currentOdometer] of [['legacy-a','active',10230],['legacy-b','inactive',90000]]){
     tx.objectStore('vehicles').put({id,status,currentOdometer,make:'MG',model:'HS',year:2026,vehicleKind:'car',preferredFuel:'بنزين 92'});
     tx.objectStore('odometerReadings').put({id:'odo-'+id,vehicleId:id,reading:currentOdometer,source:'manual',recordedAt:at});
    }
    const doc=tx.objectStore('documents');
    doc.put({id:'previous-a',vehicleId:'legacy-a'});doc.put({id:'renewed-a',vehicleId:'legacy-a',previousDocumentId:'previous-a'});
    doc.put({id:'unrelated-b',vehicleId:'legacy-b',previousDocumentId:'previous-a'});
    const prefs=tx.objectStore('settings');
    for(const [id,value] of [['activeVehicleId','legacy-a'],['uiIntroVersion','1.1.6'],['localProfile',{name:'Legacy QA',mode:'local'}],['parkingLogV1',{sentinel:'legacy-private'}]])prefs.put({id,value,updatedAt:at});
    await end;db.close();
   },version);
   await page.goto(origin+'/index.html#/home');
   await page.waitForFunction(()=>typeof createTablohDataServices==='function'&&!!document.querySelector('#app .screen'));
   const result=await page.evaluate(async()=>{
    const q=indexedDB.open('3alTablohDB',6);
    const db=await new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
    try{
     const names=['vehicles','odometerReadings','fuelEntries','maintenanceEntries','expenseEntries','documents','incidents','settings'];
     const indexes=names.filter(n=>!['settings','vehicles'].includes(n)).map(n=>db.transaction(n).objectStore(n).indexNames.contains('vehicleId'));
     const at='2026-01-02T00:00:00Z';
     const service=createTablohDataServices({database:()=>db,stores:names,uid:()=> 'legacy-new-reading',now:()=>at});
     const tx=db.transaction(service.odometerStores,'readwrite'),finish=service.complete(tx);
     service.recordOdometer(tx,'legacy-a',10300,'manual',at);await finish;
     await service.deleteDocument('previous-a','legacy-a');
     const state=await service.snapshot();
     const settings=db.transaction('settings').objectStore('settings');
     const parked=await new Promise((resolve,reject)=>{const req=settings.get('parkingLogV1');req.onsuccess=()=>resolve(req.result?.value);req.onerror=()=>reject(req.error)});
     return {indexes,state,parked};
    }finally{db.close()}
   });
   assert.ok(result.indexes.every(value=>value===(version===5)));
   assert.equal(result.state.vehicles.find(v=>v.id==='legacy-a').currentOdometer,10300);
   assert.equal(result.state.vehicles.find(v=>v.id==='legacy-b').currentOdometer,90000);
   assert.equal(result.state.odometerReadings.length,3);
   assert.equal(result.state.documents.find(d=>d.id==='renewed-a').previousDocumentId,undefined);
   assert.equal(result.state.documents.find(d=>d.id==='unrelated-b').previousDocumentId,'previous-a');
   assert.deepEqual(result.parked,{sentinel:'legacy-private'});
   assert.equal(result.state.settings.find(s=>s.id==='activeVehicleId').value,'legacy-a');
   console.log('PASS legacy DB '+version+' opened by staged app: old records/settings survive, odometer and document operations remain vehicle-scoped');
   await page.close();
  }
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
