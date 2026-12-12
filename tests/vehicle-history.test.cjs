'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const history=require('../diagnostics/vehicle-history.js');
const at=hour=>Date.UTC(2026,11,10,hour);
const inspection={id:'insp-000001',at:at(9),transport:'wifi',storedDtc:['P0300'],pendingDtc:['P0420'],permanentDtc:[],
 dtcEvidence:{storedDtc:{partial:false,controllers:[{source:'7E8',codes:['P0300']}]}},
 readiness:{mil:true,monitors:[{name:'Catalyst',supported:true,complete:false}]}};
test('an inspection becomes one entry carrying its codes and the ECU that reported them',()=>{
 const entry=history.fromInspection(inspection);
 assert.equal(entry.kind,'inspection');
 assert.deepEqual(entry.codes,['P0300','P0420']);
 assert.deepEqual(entry.ecu,['7E8']);
 assert.equal(entry.mil,'on');
 assert.equal(entry.partial,false);
 assert.equal(history.fromInspection({...inspection,id:'short'}),null);
 assert.equal(history.fromInspection({...inspection,at:0}),null);
 assert.equal(history.fromInspection(null),null);
});
test('a disconnect alert is a connection change and other alerts stay alerts',()=>{
 const disconnect=history.fromAlert({id:'a1',at:at(10),type:'disconnect',severity:'warning',source:'connection'});
 assert.equal(disconnect.kind,'connection');
 const code=history.fromAlert({id:'a2',at:at(11),type:'new-codes',severity:'notice',source:'scan',codes:['P0300','bad']});
 assert.equal(code.kind,'alert');
 assert.deepEqual(code.codes,['P0300']);
 assert.equal(history.fromAlert({id:'a3',at:at(12)}),null);
 assert.equal(history.fromAlert({id:'a4',at:0,type:'mil'}),null);
});
test('a clear record keeps before and after and says whether a re-scan ran',()=>{
 const entry=history.fromClear({id:'c1',at:at(12),before:['P0300'],after:[],rescan:true,ecu:['7E8']});
 assert.deepEqual(entry.before,['P0300']);
 assert.deepEqual(entry.after,[]);
 assert.equal(entry.rescan,true);
 assert.deepEqual(entry.codes,['P0300']);
 assert.equal(history.fromClear({at:at(12),before:['P0300']}).rescan,false);
 assert.equal(history.fromClear({at:0}),null);
});
test('the timeline merges every source newest first and drops malformed rows',()=>{
 const rows=history.buildHistory({inspections:[inspection,null],
  alerts:[{id:'a',at:at(11),type:'mil',severity:'warning',source:'vehicle'}],
  clears:[{id:'c',at:at(12),before:['P0300'],after:[],rescan:true}],
  notes:[{at:at(8),text:'  صوت تكتكة  '}]});
 assert.deepEqual(rows.map(row=>row.kind),['clear','alert','inspection','note']);
 assert.equal(rows[3].text,'صوت تكتكة');
});
test('filters narrow by kind, code, ECU, free text and date range',()=>{
 const rows=history.buildHistory({inspections:[inspection],
  alerts:[{id:'a',at:at(11),type:'new-codes',severity:'notice',source:'scan',codes:['P0420']}],
  notes:[{at:at(8),text:'زيت جديد'}]});
 assert.equal(history.filterHistory(rows,{kind:'inspection'}).length,1);
 assert.equal(history.filterHistory(rows,{code:'p0420'}).length,2);
 assert.equal(history.filterHistory(rows,{ecu:'7e8'}).length,1);
 assert.equal(history.filterHistory(rows,{text:'زيت'}).length,1);
 assert.equal(history.filterHistory(rows,{from:at(10)}).length,1);
 assert.equal(history.filterHistory(rows,{to:at(9)}).length,2);
 assert.equal(history.filterHistory(rows,{kind:'clear'}).length,0);
 assert.equal(history.filterHistory(rows,{}).length,3);
 assert.deepEqual(history.filterHistory(null,{}),[]);
});
test('the summary counts each kind and lists the codes the vehicle has shown',()=>{
 const rows=history.buildHistory({inspections:[inspection],alerts:[{id:'a',at:at(11),type:'disconnect',severity:'warning',source:'connection'}]});
 const summary=history.summarize(rows);
 assert.equal(summary.total,2);
 assert.deepEqual(summary.byKind,{inspection:1,clear:0,alert:0,connection:1,note:0});
 assert.deepEqual(summary.codes,['P0300','P0420']);
 assert.equal(summary.last,at(11));
 assert.deepEqual(history.summarize([]),{total:0,byKind:{inspection:0,clear:0,alert:0,connection:0,note:0},first:null,last:null,codes:[]});
});
test('notes are trimmed, bounded and newest first',()=>{
 assert.equal(history.normalizeNote({at:at(1),text:'   '}),null);
 assert.equal(history.normalizeNote({at:0,text:'ok'}),null);
 assert.equal(history.normalizeNote({at:at(1),text:'x'.repeat(900)}).text.length,history.NOTE_CHARS);
 assert.match(history.normalizeNote({at:at(1),text:'ok'}).id,/^note:/);
 let list=[];
 for(let index=0;index<history.NOTES_MAX+5;index++)list=history.addNote(list,{text:'note '+index},at(index%24));
 assert.equal(list.length,history.NOTES_MAX);
 assert.ok(list[0].at>=list[list.length-1].at);
 assert.equal(history.addNote(list,{text:'  '},at(2)),null);
});
test('describe speaks both languages without inventing detail',()=>{
 const entry=history.fromInspection(inspection);
 assert.equal(history.describe(entry,'ar').title,'فحص OBD');
 assert.equal(history.describe(entry,'en').title,'OBD inspection');
 assert.match(history.describe(entry,'en').detail,/P0300 P0420/);
 assert.equal(history.describe(history.fromNote({at:at(1),text:'ملاحظة'}),'ar').detail,'ملاحظة');
 assert.equal(history.describe({kind:'nope',at:at(1)},'ar'),null);
});
