'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),settings=require('../diagnostics/obd-settings.js');

test('a speed source is only accepted when the app can honour it',()=>{
 for(const good of settings.SPEED_MODES)assert.equal(settings.normalizeSpeedSource(good),good);
 for(const bad of ['',null,undefined,'OBD','satellite',0,{},['gps']])assert.equal(settings.normalizeSpeedSource(bad),'auto','speed source '+String(bad));
});

test('the speed source setting reads and writes the key the cockpit already uses',()=>{
 assert.equal(settings.SPEED_KEY,'3al-tabloh:speed-source:v1');
 const store=new Map();
 const storage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value))};
 assert.equal(settings.readSpeedSource(storage),'auto','nothing saved yet');
 assert.equal(settings.writeSpeedSource(storage,'gps'),'gps');
 assert.equal(store.get(settings.SPEED_KEY),'gps');
 assert.equal(settings.readSpeedSource(storage),'gps');
 assert.equal(settings.writeSpeedSource(storage,'nonsense'),'auto','an unusable value falls back instead of being stored');
 assert.equal(store.get(settings.SPEED_KEY),'auto');
});

test('a storage that refuses access never breaks the settings screen',()=>{
 const broken={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 assert.equal(settings.readSpeedSource(broken),'auto');
 assert.equal(settings.writeSpeedSource(broken,'obd'),'obd');
 assert.equal(settings.readSpeedSource(undefined),'auto');
 assert.equal(settings.writeSpeedSource(null,'gps'),'gps');
});

test('an adapter summary reports what was saved and nothing when it was not',()=>{
 assert.deepEqual(settings.adapterSummary(null),{state:'unset',kind:null,transport:null,target:null,reconnect:false});
 assert.deepEqual(settings.adapterSummary({kind:'serial'}),{state:'unset',kind:null,transport:null,target:null,reconnect:false},'an unknown transport is not a saved device');
 assert.deepEqual(settings.adapterSummary({kind:'wifi',host:'192.168.0.10',port:35000,reconnect:true}),
  {state:'saved',kind:'wifi',transport:'Wi-Fi TCP',target:'192.168.0.10:35000',reconnect:true});
 assert.equal(settings.adapterSummary({kind:'wifi',host:'',port:35000}).target,null,'a Wi-Fi profile with no address has no target to show');
 assert.deepEqual(settings.adapterSummary({kind:'ble',id:'AB:CD:EF',label:'ELM327'}),{state:'saved',kind:'ble',transport:'Bluetooth LE (UART)',target:'ELM327',reconnect:false});
 assert.equal(settings.adapterSummary({kind:'usb',id:'1A86:7523'}).target,'1A86:7523');
 assert.equal(settings.adapterSummary({kind:'wifi',host:'10.0.0.5',port:99999}).target,'10.0.0.5:35000','an impossible port falls back to the ELM327 default');
 assert.equal(settings.adapterSummary({kind:'classic',label:'  OBDII  '}).target,'OBDII');
});

test('a capability summary separates a complete discovery from a partial one',()=>{
 assert.deepEqual(settings.capabilitySummary(null),{state:'none',at:null,transport:null,protocol:null,advertised:0,observed:0,discoveryComplete:false});
 assert.deepEqual(settings.capabilitySummary({supportedPids:['0D','0C','0C','zz',7],observedPids:['0C','0C'],pidDiscoveryComplete:true,at:1700000000000,transport:'ble',protocol:'ISO 15765-4 CAN 11/500'}),
  {state:'complete',at:1700000000000,transport:'Bluetooth LE (UART)',protocol:'ISO 15765-4 CAN 11/500',advertised:2,observed:1,discoveryComplete:true});
 const partial=settings.capabilitySummary({supportedPids:['0C'],pidDiscoveryComplete:false,at:1700000000000,transport:'obd',protocol:42});
 assert.deepEqual(partial,{state:'partial',at:1700000000000,transport:null,protocol:null,advertised:1,observed:0,discoveryComplete:false},'an unknown transport and a non-text protocol are not shown');
});

test('the snapshot keeps units honest and never invents a conversion',()=>{
 const snapshot=settings.settingsSnapshot({profile:{kind:'wifi',host:'192.168.0.10',port:35000,reconnect:true},coverage:{supportedPids:['0C'],pidDiscoveryComplete:true,at:1700000000000},speedSource:'gps',connected:true});
 assert.equal(snapshot.connected,true);
 assert.equal(snapshot.adapter.state,'saved');
 assert.equal(snapshot.capability.state,'complete');
 assert.equal(snapshot.speedSource,'gps');
 assert.equal(snapshot.units.system,'metric');
 assert.equal(snapshot.units.speed,'km/h');
 assert.equal(snapshot.units.temperature,'°C');
 assert.equal(snapshot.units.consumption,'L/100 km');
 assert.equal(Object.hasOwn(snapshot.units,'imperial'),false,'there is no imperial unit set to choose from');
 const empty=settings.settingsSnapshot();
 assert.equal(empty.connected,false);
 assert.equal(empty.adapter.state,'unset');
 assert.equal(empty.capability.state,'none');
 assert.equal(empty.speedSource,'auto');
});
