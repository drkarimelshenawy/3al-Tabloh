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
  assert.match(source,/w\?\.parent/);
  assert.match(source,/p\.location\.origin===w\.location\.origin/);
  assert.doesNotMatch(source,/postMessage\([^)]*(?:eval|javascript:|execute)/i);
 }
});

test('OBD native bridge accepts only same-origin native host and declared transports',()=>{
 const wifi=require('../cockpit/obd-wifi.js'),transport=require('../cockpit/obd-transports.js');
 const origin='https://localhost',calls=[];
 const host={location:{origin},TablohNativeApp:true,Capacitor:{
  registerPlugin(){throw Error('availability must not register a plugin')},
  isPluginAvailable(name){calls.push(name);return ['TablohObdWifi','TablohObdSerial','TablohObdBle'].includes(name)}
 }};
 const frame={location:{origin},parent:host};
 assert.equal(wifi.available(frame),true);
 for(const kind of ['wifi','classic','ble','usb'])assert.equal(transport.available(frame,kind),true);
 for(const kind of ['Camera','Filesystem','__proto__','toString'])assert.equal(transport.available(frame,kind),false);
 assert.deepEqual([...new Set(calls)].sort(),['TablohObdBle','TablohObdSerial','TablohObdWifi']);
 for(const rejected of [{location:{origin:'https://other.invalid'},parent:host},{location:{origin},parent:{...host,TablohNativeApp:false}},{location:{origin},get parent(){throw Error('cross origin')}}]){
  assert.equal(wifi.available(rejected),false);
  assert.equal(transport.available(rejected,'wifi'),false);
 }
});
