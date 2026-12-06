'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
test('electric scooters see only charging and forged petrol saves fail before data writes',async()=>{
 const route=read('src/app/01-foundation-routing.part');
 const access=read('src/app/03-access-and-vehicles.part');
 const fuel=read('src/app/08-service-workflows.part');
 assert.match(route,/if\(root==='refuel'\)[^\n]*fuelForm\(v\)/);
 assert.match(fuel,/electricOnly=v\.vehicleKind==='scooter_electric'/);
 assert.match(fuel,/if\(!FUEL_TYPES\.includes\(type\)\|\|\(electricOnly&&type!==FUEL_ELECTRIC\)\)return/);
 assert.match(fuel,/electricOnly[^\n]*FUEL_ELECTRIC/);
 const region=access.slice(access.indexOf('async function saveFuel('),access.indexOf('function maintenanceChoice('));
 let transactions=0;
 const save=require('node:vm').runInNewContext(region+'\nsaveFuel',{
  FUEL_TYPES:['بنزين 92','كهرباء'],FUEL_ELECTRIC:'كهرباء',fuelUnit:()=> 'L',
  FormData:class {get(key){return key==='fuelType'?'بنزين 92':'1'}},
  db:{transaction(){transactions++}},
 });
 await assert.rejects(save({target:{},preventDefault(){}},{vehicleKind:'scooter_electric'},'amount'),/invalid fuel type/);
 assert.equal(transactions,0);
});
test('motorcycle catalogue remains available with images explicitly partial',()=>{
 const cat=require('../assets/motorcycle-catalog.js');
 assert.equal(cat.brands.length,30);
 assert.equal(cat.models.length,181);
 assert.equal(cat.image_coverage.fully_bundled,1);
 assert.ok(cat.ofKind('scooter_electric').every(x=>x.powertrain==='electric'));
});
test('existing car fallback and native motorcycle image UI remain intact',()=>{
 const access=read('src/app/02-alerts-and-drawer.part');
 assert.match(access,/assets\/car-sedan-generic\.jpg/);
 assert.match(access,/assets\/motorcycle-placeholder\.svg/);
 assert.match(access,/photoData:v\.photoData\|\|null/);
 assert.match(access,/motorcycleCatalogId/);
});
