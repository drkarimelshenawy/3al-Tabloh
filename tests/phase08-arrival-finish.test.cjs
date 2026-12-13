'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createArrivalFinishGate}=require('../assets/trip-session.js');
test('one-trip consent requires arrival and continuous stationary GPS plus cancellation period',()=>{
 const gate=createArrivalFinishGate(),owner='trip-car';let now=100000;
 assert.equal(gate.arm(owner,{phase:'preview',revision:1},now),false);
 assert.equal(gate.arm(owner,{phase:'guidance',revision:1},now),true);
 const sample=()=>({source:'gps',timestamp:now,kmh:0});
 assert.equal(gate.observe(sample(),owner,now),'armed');
 gate.route({phase:'arrived',revision:1},now);
 for(let i=0;i<=60;i++){now=100000+i*5000;gate.observe(sample(),owner,now)}
 assert.equal(gate.read(owner,now),'countdown');
 for(let i=0;i<6;i++){now+=5000;gate.observe(sample(),owner,now)}
 assert.equal(gate.read(owner,now),'ready');
 assert.equal(gate.observe({...sample(),kmh:30},owner,now),'waiting');
 gate.route({phase:'preview',revision:2},now);assert.equal(gate.read(owner,now),'off');
});
test('wrong trip, route replacement, missing evidence and explicit cancellation fail closed',()=>{
 const gate=createArrivalFinishGate();let now=100000;gate.arm('a',{phase:'guidance',revision:1},now);
 assert.equal(gate.read('b',now),'off');
 gate.arm('a',{phase:'guidance',revision:1},now);gate.route({phase:'arrived',revision:2},now);assert.equal(gate.read('a',now),'off');
 gate.arm('a',{phase:'guidance',revision:1},now);gate.route({phase:'arrived',revision:1},now);
 assert.equal(gate.observe({source:'obd',timestamp:now,kmh:0},'a',now),'waiting');
 gate.cancel();assert.equal(gate.read('a',now),'off');
});
