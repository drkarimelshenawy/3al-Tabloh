'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const adhan=require('../assets/adhan-4.4.6.umd.min.js');
const {normalize,egyptDay,snapshot}=require('../assets/autohome-prayer-card.js');
const cairo=normalize({kind:'city',id:'cairo'});
const t=s=>new Date(s);
test('requires location and accepts only known city/safe supported-region coordinates',()=>{
 assert.equal(normalize({kind:'city',id:'unknown'}),null);
 assert.equal(normalize({kind:'gps',lat:51.5,lng:-.12}),null);
 assert.equal(normalize({kind:'gps',lat:30,lng:'31'}),null);
 assert.equal(snapshot(adhan,null,t('2026-12-07T12:00:00Z')),null);
 assert.equal(snapshot({},cairo,t('2026-12-07T12:00:00Z')),null);
 assert.deepEqual(normalize({kind:'gps',lat:30.00041,lng:31.1236}),{kind:'gps',lat:30,lng:31.124});
});
test('five chronological calculated times, no sunrise in countdown',()=>{
 const beforeFajr=snapshot(adhan,cairo,t('2026-01-15T03:20:00Z'));
 assert.equal(beforeFajr.minutes,1);
 assert.equal(beforeFajr.next.id,'fajr');
 const afterFajr=snapshot(adhan,cairo,t('2026-01-15T03:21:00Z'));
 assert.deepEqual(afterFajr.rows.map(r=>r.id),['fajr','dhuhr','asr','maghrib','isha']);
 assert.equal(afterFajr.next.id,'dhuhr');
 assert.equal(afterFajr.rows[0].time.toISOString(),'2026-01-15T03:21:00.000Z');
});
test('uses Cairo date and summer/winter transitions regardless of phone timezone',()=>{
 const localDate=x=>egyptDay(t(x));
 assert.deepEqual(localDate('2026-12-07T22:00:00Z'),{year:2026,month:12,day:8});
 assert.deepEqual(localDate('2026-06-14T21:00:00Z'),{year:2026,month:6,day:15});
 assert.equal(snapshot(adhan,cairo,t('2026-06-15T09:00:00Z')).next.time.toISOString(),'2026-06-15T09:57:00.000Z');
});
test('after Isha explicitly counts down to tomorrow Fajr (including new year)',()=>{
 const end=snapshot(adhan,cairo,t('2026-12-31T20:00:00Z'));
 assert.equal(end.tomorrow,true);
 assert.equal(end.next.id,'fajr');
 assert.equal(end.next.time.toISOString().slice(0,10),'2027-01-01');
 assert.ok(end.minutes>0);
});
test('Aswan is not silently shown with Cairo timings',()=>{
 const d=t('2026-06-15T06:00:00Z');
 const aswan=normalize({kind:'city',id:'aswan'});
 assert.notEqual(+snapshot(adhan,aswan,d).rows[0].time,+snapshot(adhan,cairo,d).rows[0].time);
});
