'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const types=require('../diagnostics/obd-report-types.js');
const at=Date.UTC(2026,11,10,9);
const report={id:'insp-000001',at,transport:'wifi',storedDtc:['P0300'],pendingDtc:[],permanentDtc:[],
 dtcEvidence:{storedDtc:{partial:false,controllers:[{source:'7E8',codes:['P0300']}]}},
 supportedPids:['0C','0D'],
 readiness:{mil:true,partial:false,dtcCount:1,monitors:[{name:'Catalyst',supported:true,complete:false},{name:'O2 Sensor',supported:true,complete:true}]},
 freezeFrame:{'02':{dtc:['P0300']},'0C':{value:1800,unit:'rpm'}},
 coverage:{transport:'wifi',at,protocol:'ISO 15765-4 CAN',adapterKey:'a'.repeat(32),
  states:{mode01:'supported',readiness:'supported',storedCodes:'supported',clearCodes:'disabled'},
  supportedPids:['0C','0D'],observedPids:['0C'],pidDiscoveryComplete:true}};
const vehicle={nickname:'عربية البيت',make:'Fiat',model:'Tipo',year:2019};
const adapter={kind:'wifi',label:'ELM327',host:'192.168.0.10'};
const build=(type,lang='ar',ctx={})=>types.buildReport(type,{lang,report,adapter,vehicle,...ctx});
const rowsOf=(built,heading)=>built.sections.find(section=>section.heading===heading)?.rows||[];
const valueOf=(built,heading,label)=>rowsOf(built,heading).find(row=>row.label===label)?.value;
test('the four report types exist and an unknown type is refused',()=>{
 assert.deepEqual(types.ORDER,['quick','full','health','adapter']);
 assert.equal(types.buildReport('nope',{report}),null);
 assert.equal(types.buildReport('quick',{}).sections.length>0,true);
});
test('the quick scan carries vehicle, adapter, verdict and codes',()=>{
 const built=build('quick');
 assert.equal(built.title,'فحص سريع');
 assert.equal(valueOf(built,'التقرير','المركبة'),'عربية البيت');
 assert.equal(valueOf(built,'التقرير','المحوّل'),'WIFI · ELM327');
 assert.equal(valueOf(built,'التقرير','البروتوكول'),'ISO 15765-4 CAN');
 assert.equal(valueOf(built,'النتيجة','الحكم'),'فيه أعطال محفوظة تحتاج فحص');
 assert.equal(valueOf(built,'النتيجة','الأكواد'),'P0300');
 assert.equal(valueOf(built,'النتيجة','لمبة الأعطال'),'مضاءة');
 assert.equal(valueOf(built,'النتيجة','مراقبات غير مكتملة'),'1');
});
test('the full report attributes codes to the ECU that reported them',()=>{
 const built=build('full','en');
 const codes=rowsOf(built,'Codes');
 assert.deepEqual(codes[0],{label:'Stored DTCs',value:'P0300'});
 assert.deepEqual(codes[1],{label:'ECU 7E8',value:'P0300'});
 assert.equal(valueOf(built,'Supported functions','Clear codes'),'disabled');
 assert.equal(valueOf(built,'Readiness monitors','Catalyst'),'Incomplete');
 assert.equal(valueOf(built,'Freeze frame','0C'),'1800 rpm');
 assert.equal(valueOf(built,'Supported PIDs','List complete'),'Yes');
 assert.equal(built.title,'Full diagnostic report');
});
test('the health report says which areas were not measured instead of guessing',()=>{
 const built=build('health');
 assert.equal(valueOf(built,'المحاور','البطارية'),'غير مقاسة عبر OBD-II هنا');
 assert.equal(valueOf(built,'المحاور','ناقل الحركة'),'غير مقاس');
 assert.equal(valueOf(built,'المحاور','ضغط الإطارات'),'غير مقاس');
 assert.equal(valueOf(built,'المحاور','الجاهزية'),'عدد غير مكتمل: 1');
 assert.equal(valueOf(built,'المحاور','أكواد المحرك'),'توجد أكواد محفوظة');
});
test('the adapter report describes what the adapter proved',()=>{
 const built=build('adapter');
 assert.equal(valueOf(built,'اختبار المحوّل','المحوّل'),'WIFI · ELM327');
 assert.equal(valueOf(built,'اختبار المحوّل','الحساسات المكتشفة'),'2');
 assert.equal(valueOf(built,'اختبار المحوّل','الاكتشاف مكتمل'),'نعم');
 assert.equal(rowsOf(built,'القدرات').length,4);
});
test('everything the app did not measure is listed as unavailable',()=>{
 const built=types.buildReport('quick',{lang:'en',report:null,adapter:null,vehicle:null});
 assert.ok(built.missing.includes('No stored inspection'));
 assert.ok(built.missing.includes('Adapter identity is not recorded for this vehicle'));
 assert.equal(built.vehicle,'');
 assert.ok(built.limits[0].startsWith('Scope: standard OBD-II'));
 const bare=types.buildReport('full',{lang:'en',report:{...report,coverage:null,readiness:null,freezeFrame:{},supportedPids:[]},adapter});
 assert.ok(bare.missing.some(text=>/Protocol and supported functions/.test(text)));
 assert.ok(bare.missing.some(text=>/Readiness monitors/.test(text)));
 assert.ok(bare.missing.some(text=>/freeze frame/.test(text)));
});
test('the short share text stays short and keeps the limits line',()=>{
 const built=build('quick');
 const text=types.textShare(built,'ar');
 assert.ok(text.length<=900);
 assert.ok(text.startsWith('فحص سريع'));
 assert.ok(text.includes('عربية البيت'));
 assert.ok(text.includes('OBD-II'));
 assert.equal(types.textShare(null),'');
});
test('the vehicle label falls back to make, model and year',()=>{
 assert.equal(types.vehicleLabel(vehicle),'عربية البيت');
 assert.equal(types.vehicleLabel({make:'Fiat',model:'Tipo',year:2019}),'Fiat Tipo 2019');
 assert.equal(types.vehicleLabel(null),'');
 assert.equal(types.adapterLabel(null,'en'),'Not recorded');
});
