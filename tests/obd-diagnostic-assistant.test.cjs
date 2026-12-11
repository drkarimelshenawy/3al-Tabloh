'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {diagnosticAssistantEvidence:evidence}=require('../cockpit/obd-transports.js');
const report={storedDtc:['P0300','P0171'],pendingDtc:['P0300'],permanentDtc:null,readiness:{mil:true},
 dtcEvidence:{storedDtc:{partial:true,controllers:[{source:'7E8',codes:['P0300']},{source:null,codes:['P0300']},{source:'bad',codes:['P0300']},{source:'7E9',codes:['P0171']}]}},freezeFrame:{'02':{dtc:['P0300']}}};
test('assistant retains scan categories, partial evidence and verified ECU addresses',()=>{
 assert.deepEqual(evidence(report,'P0300',{related:['P0171','P0301','P0171']}),{code:'P0300',categories:['storedDtc','pendingDtc'],incomplete:['storedDtc','permanentDtc'],controllers:['7E8'],relatedObserved:['P0171'],freezeCodeReported:true,mil:true});
});
test('reference relationship never invents a detected code',()=>{
 assert.equal(evidence(report,'P0301',{related:['P0300']}),null);
 assert.equal(evidence(report,'invalid'),null);
 assert.deepEqual(evidence(report,'P0300',{related:['P0300','P0301','garbage']}).relatedObserved,[]);
});
test('missing reference or freeze frame does not prevent verified facts',()=>{
 const actual=evidence({storedDtc:[],pendingDtc:['P9999','P0123'],permanentDtc:[]},'P0123');
 assert.deepEqual(actual,{code:'P0123',categories:['pendingDtc'],incomplete:[],controllers:[],relatedObserved:[],freezeCodeReported:false,mil:null});
});
