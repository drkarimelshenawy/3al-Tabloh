'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),obd=require('../cockpit/obd-transports.js'),decoder=require('../diagnostics/obd-pid-core.js');
test('isolated synthetic self-test checks all seven PIDs and two missing or invalid responses',async()=>{const result=await obd.selfTest(decoder);assert.equal(result.simulation,true);assert.equal(result.passed,9);assert.equal(result.total,9)});
test('self-test does not report fabricated success when decoder is broken',async()=>{const result=await obd.selfTest({decode:()=>null});assert.equal(result.simulation,true);assert.ok(result.passed<result.total)});
test('self-test UI and existing native paths both remain explicit',()=>{const html=fs.readFileSync('cockpit/index.html','utf8');for(const id of ['obdSelfTest','obdSelfResult','obdConnect','obdLive','obdDisconnect'])assert.ok(html.includes('id="'+id+'"'));assert.match(html,/محاكاة معزولة/);});
