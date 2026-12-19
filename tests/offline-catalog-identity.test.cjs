'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {connect,packagesOf}=require('../cockpit/native-trip.js');
const oldProfile={balanced:{total:5,received:5,installed:true,mapInstalled:true}};
test('empty or unkeyed catalogue never creates a Cairo/Suez package; explicit legacy IDs remain usable',()=>{
 assert.deepEqual(packagesOf({packages:{}}),[]);
 assert.deepEqual(packagesOf({profiles:oldProfile}),[]);
 const explicit=packagesOf({id:'cairo-suez-balanced-v1',name:'Old corridor',profiles:oldProfile,roadsInstalled:true,installed:true});
 assert.equal(explicit[0].id,'cairo-suez-balanced-v1');
 assert.equal(explicit[0].installed,true);
});
test('missing or malformed availability and implicit actions never enter a native download',async()=>{
 let observed=[];const plugin={info:async()=>({packages:{}}),
  checkDataAvailability:async data=>{observed.push(data);return {state:'odd-provider-value'}},
  download(){throw new Error('unexpected download')},remove(){throw new Error('unexpected remove')}};
 const cap={getPlatform:()=>'android',isPluginAvailable:()=>true,registerPlugin:()=>plugin};
 let ready;const initialized=new Promise(resolve=>{ready=resolve});
 const bridge=connect(cap,ready);await initialized;
 assert.deepEqual(bridge.packages,[]);assert.equal(bridge.region,undefined);
 assert.deepEqual(await bridge.checkDataAvailability({kind:'bad',id:'delta'}),{state:'unknown'});
 assert.deepEqual(await bridge.checkDataAvailability({kind:'search',id:'../../bogus'}),{state:'unknown'});
 assert.deepEqual(await bridge.checkDataAvailability({kind:'graph',id:'delta'}),{state:'unknown'});
 await assert.rejects(bridge.remove(),/invalid-trip-package/);
 await assert.rejects(bridge.download(new AbortController().signal,()=>{}),/invalid-trip-package/);
 assert.deepEqual(observed,[{kind:'graph',id:'delta'}]);
});
