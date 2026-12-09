'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {egyptianNumber,egyptianRoadName,arabicVoice,turnCue}=require('../cockpit/hybrid-navigation.js');
const plain=s=>s.replace(/\p{M}/gu,'');
const step=(type,modifier,fields={},name='')=>({name,maneuver:{type,modifier,...fields}});

test('voice speaks Egyptian distance inflections as words rather than digits',()=>{
 const uturn=step('turn','uturn');
 assert.equal(plain(arabicVoice(uturn,'advance',200)),'بعد ميتين متر، لف وارجع في الاتجاه التاني.');
 assert.match(plain(arabicVoice(uturn,'advance',2)),/^بعد مترين، /);
 assert.match(plain(arabicVoice(uturn,'advance',1)),/^بعد متر واحد، /);
 assert.equal(plain(egyptianNumber(125)),'مية وخمسة وعشرين');
 assert.equal(plain(egyptianNumber(25)),'خمسة وعشرين');
});
test('Egyptian right/left voice keeps familiar spoken words without changing map labels',()=>{
 const left=step('turn','left'),right=step('turn','right');
 assert.equal(plain(arabicVoice(left,'now',10)),'دلوقتي، لف شمال.');
 assert.equal(plain(arabicVoice(right,'now',10)),'دلوقتي، لف يمين.');
 assert.match(arabicVoice(left,'now',10),/شِمال/);
 assert.deepEqual(turnCue(left.maneuver),{direction:'left',label:'لف شمال'});
 assert.equal(plain(arabicVoice(step('fork','right'),'now',10)),'دلوقتي، خليك ناحية اليمين.');
 assert.equal(plain(arabicVoice(step('off ramp','left'),'now',10)),'دلوقتي، خد المخرج ناحية الشمال.');
});
test('roundabouts speak verified ordinal exits and do not guess missing ones',()=>{
 assert.equal(plain(arabicVoice(step('roundabout','right',{exit:2}),'now',10)),'دلوقتي، في الدوار، خد المخرج التاني.');
 assert.equal(plain(arabicVoice(step('rotary','right',{exit:12}),'now',10)),'دلوقتي، في الدوار، خد المخرج رقم اتناشر.');
 assert.match(plain(arabicVoice(step('roundabout','right'),'now',10)),/ادخل الدوار/);
 assert.doesNotMatch(arabicVoice(step('roundabout','right',{exit:100}),'now',10),/المَخْرَج/);
});
test('road-name pronunciation adds vowels to known words and reads Arabic street numbers',()=>{
 const name=egyptianRoadName('محور ٢٦ يوليو');
 assert.match(name,/مِحْوَر/);
 assert.equal(plain(name),'محور ستة وعشرين يوليو');
 assert.equal(egyptianRoadName('I-95'),'');
 assert.equal(plain(arabicVoice(step('turn','right',{},'طريق السويس'),'now',10)),'دلوقتي، لف يمين، على طريق السويس.');
});
test('arrival is spoken only at arrival, not on the approach',()=>{
 const arrival=step('arrive','straight');
 assert.equal(plain(arabicVoice(arrival,'arrival-approach',50)),'قربت توصل.');
 assert.equal(plain(arabicVoice(arrival,'arrived',0)),'وصلت لوجهتك.');
});
