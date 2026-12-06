const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs/promises'),http=require('node:http');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
(async()=>{
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const body=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(body)}
 catch{res.writeHead(404).end()}
});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
try{
const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
await page.goto(origin+'/index.html');
await page.locator('.onboarding-v05').waitFor();
const tx=async (op)=>page.evaluate(async op=>{
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('3alTablohDB');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
 const tx=db.transaction(['vehicles','settings','fuelEntries','expenseEntries'],'readwrite');
 const t=new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=()=>rej(tx.error)});
 if(op==='seed'){
   tx.objectStore('vehicles').put({id:'car',make:'Test',model:'Car',year:2020,currentOdometer:100,vehicleKind:'car',status:'active',preferredFuel:'غاز طبيعي'});
   tx.objectStore('vehicles').put({id:'ev',make:'Test',model:'Scooter',year:2022,currentOdometer:100,vehicleKind:'scooter_electric',status:'active',preferredFuel:'كهرباء'});
   tx.objectStore('settings').put({id:'activeVehicleId',value:'car'});
 }
 if(op==='ev')tx.objectStore('settings').put({id:'activeVehicleId',value:'ev'});
 const rows={};for(const n of ['fuelEntries','expenseEntries','settings']){const req=tx.objectStore(n).getAll();req.onsuccess=()=>rows[n]=req.result}
 await t;db.close();return rows;
},op);
await tx('seed');
await page.goto(origin+'/index.html#/settings/fuel');
await page.locator('input[name="غاز طبيعي"]').fill('13');
await page.locator('input[name="كهرباء"]').fill('3.39');
await page.locator('#fuelSettings button').click();
await page.waitForFunction(()=>document.body.innerText.includes('تم حفظ الأسعار'));
await page.goto(origin+'/index.html#/refuel');
await page.locator('#fuelSheet').waitFor();
assert.equal(await page.locator('#rfOtherFuel').inputValue(),'غاز طبيعي');
assert.match(await page.locator('#rfPriceUnit').innerText(),/م³/);
await page.locator('input[name="amount"]').fill('156');
assert.equal(await page.locator('#fuelLiters').innerText(),'12.00');
await page.locator('input[name="odo"]').fill('120');
await page.locator('.rf-save').click();
await page.waitForFunction(()=>!location.hash.includes('refuel'));
await tx('ev');
await page.goto(origin+'/index.html#/refuel');
await page.locator('#fuelSheet').waitFor();
assert.equal(await page.locator('input[name="fuelType"]').inputValue(),'كهرباء');
assert.match(await page.locator('#rfPriceUnit').innerText(),/ك\.و\.س/);
assert.equal(await page.locator('#rfFull').isVisible(),false);
await page.locator('[data-mode="liters"]').click();
await page.locator('input[name="liters"]').fill('30');
await page.locator('input[name="odo"]').fill('120');
assert.equal(await page.locator('#fuelTotal').innerText(),'101.7');
await page.locator('.rf-save').click();
await page.waitForFunction(()=>!location.hash.includes('refuel'));
let rows=await tx('read');
const pairs=Object.fromEntries(rows.fuelEntries.map(f=>[f.vehicleId,[f.quantity,f.quantityUnit,f.total,f.liters]]));
assert.deepEqual(pairs,{car:[12,'m3',156,undefined],ev:[30,'kWh',101.7,undefined]});
assert.equal(rows.expenseEntries.length,2);
await page.goto(origin+'/index.html#/activity/log');
await page.waitForFunction(()=>document.body.innerText.includes('ك.و.س'));
assert.deepEqual(errors,[]);
console.log('PASS Chromium: settings -> CNG by amount -> EV by quantity -> saved records, expenses and history units');
}finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(error=>{console.error(error);process.exitCode=1});
