'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFix,canSaveFix,directions}=require('../assets/parking-ui.js');
const fix=(timestamp,accuracy=20,longitude=31.22,speed=0)=>({timestamp,coords:{latitude:30.06,longitude,accuracy,speed}});
test('parking rejects stale, inaccurate, malformed and moving fixes',()=>{
 assert.equal(readFix(fix(1000),20000),null);
 assert.equal(readFix(fix(1000,20,181),1000),null);
 assert.equal(canSaveFix(null,readFix(fix(1000,48),1000)),false);
 assert.equal(canSaveFix(null,readFix(fix(1000,5,31.22,3),1000)),false);
 assert.equal(canSaveFix(null,readFix(fix(1000,8),1000)),true);
});
test('ordinary parking fix needs two distinct nearby samples',()=>{
 const first=readFix(fix(1000),1000);
 assert.equal(canSaveFix(first,first),false);
 assert.equal(canSaveFix(first,readFix(fix(2000,18,31.221),2000)),false);
 assert.equal(canSaveFix(first,readFix(fix(2000,18,31.220074),2000)),true);
});
test('pedestrian directions use only the accepted pin, never a journey',()=>{
 const url=new URL(directions({latitude:30.06,longitude:31.22}));
 assert.equal(url.origin,'https://www.google.com');
 assert.equal(url.searchParams.get('destination'),'30.06,31.22');
 assert.equal(url.searchParams.get('travelmode'),'walking');
 assert.equal(directions({latitude:999,longitude:0}),'');
});
