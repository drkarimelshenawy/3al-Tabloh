'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {turnCue,arabicVoice}=require('../cockpit/hybrid-navigation.js');
test('Drive Mode displays the real maneuver without guessing an unknown turn',()=>{
 assert.deepEqual(turnCue({type:'turn',modifier:'left'}),{direction:'left',label:'لف شمال'});
 assert.equal(turnCue({type:'turn',modifier:'right'}).label,'لف يمين');
 assert.equal(turnCue({type:'roundabout',modifier:'right',exit:2}).label,'خد المخرج ٢');
 assert.equal(turnCue({type:'turn',modifier:'uturn'}).direction,'uturn');
 assert.equal(turnCue({type:'turn',modifier:'unknown'}),null);
 assert.equal(turnCue({type:'arrive'},true).direction,'arrive');
});
test('Arabic speech is concise and names when to turn',()=>{
 assert.equal(arabicVoice('لف شمال','advance','٣٠٠'),'بعد ٣٠٠ متر، لف شمال');
 assert.equal(arabicVoice('لف يمين','now','٠'),'لف يمين دلوقتي');
 assert.equal(arabicVoice('وصلت للوجهة','arrived','٠'),'وصلت للوجهة');
});
