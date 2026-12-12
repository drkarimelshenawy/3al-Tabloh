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
 const plain=s=>s.replace(/\p{M}/gu,'');
 const step=(type,modifier)=>({maneuver:{type,modifier}});
 assert.equal(plain(arabicVoice(step('turn','left'),'advance',300)),'بعد تلتمية متر، لف شمال.');
 assert.equal(plain(arabicVoice(step('turn','right'),'now',0)),'دلوقتي، لف يمين.');
 assert.equal(plain(arabicVoice(step('arrive','straight'),'arrived',0)),'وصلت لوجهتك.');
});
