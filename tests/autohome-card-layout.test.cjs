'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{normalize,startAllowed}=require('../assets/autohome-card-layout.js');
test('only the four fixed slots are configurable and bad picks fall back',()=>{
 assert.deepEqual(normalize({clock:'prayer',navigation:'garbage',vehicle:'parking',extra:'weather'}),{clock:'prayer',navigation:'original',media:'original',vehicle:'parking'});
 assert.equal(normalize({media:'maintenance'}).media,'maintenance');
});
test('editing is blocked for live navigation, moving vehicle and enforced safety',()=>{
 const now=100000;
 for(const phase of ['guidance','waiting','rerouting'])assert.equal(startAllowed({phase,now}),false);
 assert.equal(startAllowed({speed:{kmh:34,at:now-100},now}),false);
 assert.equal(startAllowed({speed:{kmh:0,at:now-100},now}),true);
 assert.equal(startAllowed({guard:'active',now}),false);
});
