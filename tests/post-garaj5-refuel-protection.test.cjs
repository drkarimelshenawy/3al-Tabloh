'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('src/app/08-service-workflows.part','utf8');
const workflows=fs.readFileSync('src/app/03-access-and-vehicles.part','utf8');
const css=fs.readFileSync('assets/app.css','utf8');
test('protected refuel machine remains structurally and functionally intact',()=>{
 for(const token of ['function fuelDigits(value)','class="rf-machine"','class="rf-display"','id="rfDigits"','class="rf-entry"','class="rf-nozzle"','class="rf-results"','id="fuelTotal"','id="fuelLiters"'])
  assert.ok(source.includes(token),'missing protected refuel token: '+token);
 assert.match(source,/const calc=\(\)=>\{const p=\+f\.price\.value,a=mode==='amount'\?\+f\.amount\.value:\+f\.liters\.value\*p,l=mode==='liters'\?\+f\.liters\.value:p>0\?a\/p:0/);
 assert.match(source,/\[50,100,500,1000,5000\]/);
 assert.match(source,/f\.querySelectorAll\('\[data-step\]'\)/);
 assert.match(source,/validReading\(\+f\.odo\.value,v,false,true\)/);
 assert.match(source,/await saveFuel\(e,latest,mode\)/);
 assert.match(workflows,/async function saveFuel\(e,v,mode\)/);
 for(const token of ["tx.objectStore('fuelEntries').add","tx.objectStore('expenseEntries').add","recordOdo(tx,v,odo,'fuel',t)","await dataServices.complete(tx)"])
  assert.ok(workflows.includes(token),'missing atomic refuel persistence token: '+token);
 assert.ok(source.includes('shell(`\${appHeader()}<section class="refuel-page">'),'refuel page must use universal app frame');
});
test('shared design rules do not target the protected machine subtree',()=>{
 const pg5=css.slice(css.indexOf('Post GARAJ 5 — unified frame'));
 assert.ok(pg5.length>0);
 assert.doesNotMatch(pg5,/\.rf-machine\s*[{,]|\.rf-display\s*[{,]|\.rf-digits\s*[{,]|\.rf-entry\s*[{,]|\.rf-results\s*[{,]/);
});
