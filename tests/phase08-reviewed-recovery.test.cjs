'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createReviewedRecoveryGate}=require('../cockpit/gps-speed.js');
test('reviewed recovery requires a failed existing GPS owner and is rate limited',()=>{
 let now=100000;const gate=createReviewedRecoveryGate(()=>now);
 const state={phase:'error-active',wanted:true,navigationWanted:false,hidden:false,explicitStopped:false,retrying:false,pending:false};
 for(const patch of [{phase:'tracking'},{phase:'stopped'},{wanted:false},{hidden:true},{explicitStopped:true},{retrying:true},{pending:true},{hidden:undefined}])assert.equal(gate.claim({...state,...patch}),false);
 assert.equal(gate.claim(state),true);
 now+=29999;assert.equal(gate.claim(state),false);
 now++;assert.equal(gate.claim({...state,wanted:false,navigationWanted:true}),true);
 now--;assert.equal(gate.claim(state),false);
});
test('assistant retry uses the existing GPS owner, no permission prompt, and rechecks parked review',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const gps=read('cockpit/gps-speed.js'),assistant=read('intelligence/cockpit-health.js');
 assert.ok(gps.includes('retry(wanted,false,allowed)'));
 assert.ok(gps.includes('token===request&&!doc.hidden&&allowed()'));
 assert.ok(assistant.includes('requestReviewedRecovery(allowed)'));
 assert.ok(assistant.includes('const allowed=()=>safe()&&retry.isConnected'));
});
