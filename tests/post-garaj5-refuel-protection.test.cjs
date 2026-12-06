'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('src/app/08-service-workflows.part','utf8');
const workflows=fs.readFileSync('src/app/03-access-and-vehicles.part','utf8');
const css=fs.readFileSync('assets/app.css','utf8');
test('protected refuel machine remains structurally and functionally intact',()=>{
 for(const token of ['function fuelDigits(value)','class="rf-machine"','class="rf-display"','id="rfDigits"','class="rf-entry"','class="rf-nozzle"','class="rf-results"','id="fuelTotal"','id="fuelLiters"'])
  assert.ok(source.includes(token),'missing protected refuel token: '+token);
 const start=workflows.indexOf('function fuelEntryAmounts('),end=workflows.indexOf('async function saveFuel(',start);
 assert.ok(start>=0&&end>start);
 const amounts=require('node:vm').runInNewContext(workflows.slice(start,end)+'\nfuelEntryAmounts');
 assert.equal(amounts(0,20,200,'amount').value,10);
 assert.equal(amounts(12,13,0,'liters').total,156);
 assert.equal(amounts(30,3.39,0,'liters').total,101.70);
 assert.match(source,/fuelEntryAmounts\(\+f\.liters\.value,p,\+f\.amount\.value,mode\)/);
 assert.match(source,/\[50,100,500,1000,5000\]/);
 assert.match(source,/f\.querySelectorAll\('\[data-step\]'\)/);
 assert.match(source,/validReading\(\+f\.odo\.value,v,false,true\)/);
 assert.match(source,/await saveFuel\(e,latest,mode,editedPrices\.get/);
 assert.match(workflows,/async function saveFuel\(e,v,mode,manualPriceAt=null\)/);
 for(const token of ["tx.objectStore('fuelEntries').add","tx.objectStore('expenseEntries').add","recordOdo(tx,v,odo,'fuel',t)","const done=dataServices.complete(tx)"])
  assert.ok(workflows.includes(token),'missing atomic refuel persistence token: '+token);
 assert.ok(source.includes('shell(`\${appHeader()}<section class="refuel-page">'),'refuel page must use universal app frame');
});
test('shared design rules do not target the protected machine subtree',()=>{
 const pg5=css.slice(css.indexOf('Post GARAJ 5 — unified frame'));
 assert.ok(pg5.length>0);
 assert.doesNotMatch(pg5,/\.rf-machine\s*[{,]|\.rf-display\s*[{,]|\.rf-digits\s*[{,]|\.rf-entry\s*[{,]|\.rf-results\s*[{,]/);
});
