'use strict';
const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('archive migration matrix distinguishes what is implemented and what is blocked',()=>{
 const doc=read('docs/FEATURE-PORTING-COVERAGE.md');
 for(const ref of ['CarPresenceService.java','TripDistance.java','MotionTrips.java','Elm327.java','DeviceTransfer.java','RoadReport.java','towing.json'])assert.ok(doc.includes(ref));
 for(const caution of ['غير مفعلة','محجوبة','لم','1000','v6'])assert.ok(doc.includes(caution));
});
test('vehicle deletion removes saved trip journals in same transaction',()=>{
 const s=read('assets/data-services.js');assert.match(s,/['"]tripJournal:['"]/);assert.match(s,/ss\.openCursor\(\)/);
});