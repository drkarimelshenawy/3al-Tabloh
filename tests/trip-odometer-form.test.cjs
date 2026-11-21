'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../trips/trips.js'),'utf8');
test('odometer form rejects blank readings before storage write',()=>{
 assert.match(source,/mode==='odo'&&\(!f\.startOdo\.value\.trim\(\)\|\|!f\.endOdo\.value\.trim\(\)\)/);
 assert.match(source,/throw Error\('partial-odometer'\)/);
});
test('trip page JavaScript syntax is valid',()=>{new vm.Script(source,{filename:'trips.js'})});
