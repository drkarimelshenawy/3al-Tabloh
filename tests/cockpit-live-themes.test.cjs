'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {normalize,read,effective,key}=require('../cockpit/cockpit-theme-picker.js');
test('launcher and drive restore independent appearance without reading the legacy key',()=>{
 const stored=new Map([[key+'drive',JSON.stringify({theme:'night-gt',gauge:'digital'})],[key+'autohome',JSON.stringify({theme:'studio',gauge:'hybrid'})]]);
 const store={getItem:k=>stored.get(k)};
 assert.deepEqual(read(store,'drive'),{theme:'night-gt',gauge:'digital'});
 assert.deepEqual(read(store,'autohome'),{theme:'studio',gauge:'theme'});
 assert.deepEqual(normalize('drive',{theme:'studio',gauge:'bad'}),{theme:'original',gauge:'theme'});
 assert.deepEqual(normalize('autohome',{theme:'day-sport'}),{theme:'original',gauge:'theme'});
});
test('gauge mode may override the theme but never appears on AutoHome',()=>{
 assert.equal(effective('drive',normalize('drive',{theme:'night-gt'})),'hybrid');
 assert.equal(effective('drive',normalize('drive',{theme:'day-sport'})),'digital');
 assert.equal(effective('drive',normalize('drive',{theme:'night-gt',gauge:'sport-bar'})),'sport-bar');
 assert.equal(effective('autohome',normalize('autohome',{theme:'lounge'})),null);
 assert.equal(effective('drive',read({getItem(){throw Error('storage blocked')}},'drive')),'classic');
});

test('approved gauges persist independently of themes and remain Drive-only',()=>{
 for(const gauge of ['track-sport','pit-lane','apex-gt','light-arc','road-sport','blue-hud']){
  assert.equal(effective('drive',normalize('drive',{theme:'night-gt',gauge})),gauge);
  assert.equal(effective('autohome',normalize('autohome',{theme:'studio',gauge})),null);
 }
});
