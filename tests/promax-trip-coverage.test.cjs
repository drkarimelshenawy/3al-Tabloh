'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {statistics}=require('../assets/trip-session.js');
const now=new Date(2026,11,14,12).getTime();
const trip=(id,extra={})=>({id,vehicleId:'car',phase:'finished',startedAt:now-3600000,endedAt:now-1000,locationAt:now-5000,distanceM:10000,durationMs:1800000,...extra});
const calc=rows=>statistics(rows,'day',now,0,{vehicleId:'car'});
test('totals exclude disabled, corrupt, legacy and implausible trip measurements',()=>{
 const s=calc([trip('valid'),trip('disabled',{statistics:false}),trip('no-fix',{locationAt:null}),trip('legacy',{phase:undefined}),trip('impossible',{distanceM:1000000}),trip('bad-window',{startedAt:now})]);
 a.equal(s.count,6);a.equal(s.distanceM,10000);a.equal(s.distanceSamples,1);
 a.equal(s.durationMs,5400000);a.equal(s.durationSamples,3);
 a.equal(s.speedSamples,1);a.equal(s.recordedAverageKmh,20);
 a.equal(s.days[0].distanceSamples,1);a.equal(s.days[0].durationSamples,3);
});
test('missing and zero-distance evidence is not a verified zero kilometre trip',()=>{
 const s=calc([trip('no-fix',{locationAt:undefined}),trip('zero',{distanceM:0}),trip('disabled',{statistics:false})]);
 a.equal(s.count,3);a.equal(s.distanceSamples,0);a.equal(s.distanceM,0);a.equal(s.speedSamples,0);a.equal(s.recordedAverageKmh,null);a.equal(s.durationSamples,2);
});
test('scope and duplicate filtering precede evidence totals',()=>{
 const s=calc([trip('same',{vehicleId:'other'}),trip('same'),trip('same'),trip('unknown-time',{durationMs:0})]);
 a.equal(s.count,2);a.equal(s.distanceSamples,2);a.equal(s.durationSamples,1);a.equal(s.distanceM,20000);a.equal(s.durationMs,1800000);
});
test('legacy unscoped statistics keep their original result contract',()=>{
 const s=statistics([trip('legacy',{phase:undefined})],'day',now);
 a.equal(s.distanceM,10000);a.equal(s.durationMs,1800000);a.equal(Object.hasOwn(s,'distanceSamples'),false);
});
test('production dialog distinguishes unavailable measurements from numeric zero',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const s=fs.readFileSync(path.join(__dirname,'../assets/trip-session.js'),'utf8');
 a.ok(s.includes("s.distanceSamples===0?say('المسافة غير متاحة','Distance unavailable')"));
 a.ok(s.includes("s.durationSamples===0?say('المدة غير متاحة','Duration unavailable')"));
 a.ok(s.includes('Distance coverage: '));a.ok(s.includes('Duration coverage: '));
});
