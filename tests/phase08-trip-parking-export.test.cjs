'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {cleanEntry}=require('../assets/parking-log.js');
const {recordedTripCsv}=require('../assets/trip-session.js');
test('parking notes preserve legacy record shape and validate the optional immutable field',()=>{
 const row={id:'12345678-1234-4123-8123-123456789abc',latitude:30,longitude:31,accuracy:9,vehicleId:'car',vehicleLabel:'car',parkedAt:'2026-12-13T00:00:00Z'};
 assert.equal(cleanEntry(row).note,undefined);
 assert.equal(cleanEntry({...row,note:'  level 2  '}).note,'level 2');
 assert.deepEqual(cleanEntry({...row,note:' '}),cleanEntry(row));
 for(const note of [123,'a'.repeat(201),'a\u0000b'])assert.throws(()=>cleanEntry({...row,note}),/parking-invalid-note/);
});
test('recorded trip CSV is summary-only, protects spreadsheet cells and distinguishes missing metrics',()=>{
 const row={id:'PRIVATE-ID',vehicleId:'car-private',phase:'finished',startedAt:1000,endedAt:61000,durationMs:60000,distanceM:1000,locationAt:60000,purpose:'custom',categoryLabel:'=formula',notes:'  @sum("x") ',points:[{lat:30,lon:31}]};
 const csv=recordedTripCsv(row,100000);
 assert.ok(csv.startsWith('\uFEFFstarted_utc,ended_utc'));
 assert.ok(csv.includes('"\'=formula"'));assert.ok(csv.includes('"\'@sum(""x"")"'));
 assert.doesNotMatch(csv,/PRIVATE-ID|car-private/);assert.ok(csv.includes('"60"'));
 assert.throws(()=>recordedTripCsv({...row,phase:'running'},100000));
 assert.ok(recordedTripCsv({...row,statistics:false},100000).includes('"1","","","","custom"'));
});
