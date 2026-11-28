'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('vehicle setup is progressive without dropping required data fields',()=>{
 const source=fs.readFileSync('src/app/03-access-and-vehicles.part','utf8');
 assert.match(source,/data-wizard-step="0"/);
 assert.match(source,/data-wizard-step="4"/);
 assert.match(source,/validateWizardStep/);
 for(const name of ['vehicleKind','make','model','year','odometer'])
  assert.ok(source.includes(name),'missing vehicle field: '+name);
 assert.match(source,/await addVehicle\(/);
});
test('embedded cockpit uses only the restricted native OBD plugin allow-list',()=>{
 for(const path of ['cockpit/obd-wifi.js','cockpit/obd-transports.js']){
  const source=fs.readFileSync(path,'utf8');
  assert.match(source,/TablohObd(?:Wifi|Serial|Ble)/);
  assert.match(source,/window\.parent/);
  assert.doesNotMatch(source,/postMessage\([^)]*(?:eval|javascript:|execute)/i);
 }
});
