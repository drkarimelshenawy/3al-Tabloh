'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {releaseCode}=require('../scripts/release-version.cjs');
const {marker,cacheMarker}=require('../assets/appcore-web-update.js');
test('three-part names keep monotonic Android codes after four-part history',()=>{
 const cases={'1.0.9.8':1000908,'1.0.10.1':1001001,'1.1.0':1010000,'1.1.1':1010100,'1.1.2':1010200,'1.1.3':1010300,'1.1.4':1010400};
 let previous=0;
 for(const [name,value] of Object.entries(cases)){
  const code=releaseCode(name);
  assert.equal(code,value);assert.ok(code>previous);previous=code;
  assert.equal(marker(name).versionName,name);assert.equal(marker(name).versionCode,code);
  assert.deepEqual(cacheMarker('3al-tabloh-v'+name+'-r165'),marker(name));
 }
});
test('invalid release names remain fail-closed',()=>{
 for(const name of ['0.0.0','01.1.0','1.01.0','1.1','1.1.100','1.1.0-rc.1','1.1.0.0.0',null]){
  assert.throws(()=>releaseCode(name));assert.throws(()=>marker(name));
 }
});
