'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {clean,layout,illustration}=require('../cockpit/cockpit-theme-preview');
const options={drive:['original','night-gt','day-sport'],autohome:['original','lounge','studio']};
test('theme appearance fixture is mode-specific and all boxes fit both orientations',()=>{
 assert.deepEqual(clean('drive','lounge'),['drive','original']);
 assert.deepEqual(clean('autohome','day-sport'),['autohome','original']);
 assert.equal(clean('other','original'),null);
 for(const mode in options)for(const theme of options[mode])for(const portrait of [false,true]){
  const w=portrait?240:400,h=portrait?337:227;
  for(const [x,y,a,b] of Object.values(layout(mode,theme,portrait)))assert.ok(x>=0&&y>=0&&x+a<=w&&y+b<=h);
 }
});
test('preview is bilingual, noninteractive and independent of live data/network',()=>{
 for(const mode in options)for(const theme of options[mode])for(const portrait of [false,true]){
  for(const ar of [false,true]){
   const frame=illustration(mode,theme,portrait,ar);
   assert.match(frame,ar?/بيانات توضيحية/:/Sample data/);
   assert.doesNotMatch(frame,/<(script|button|iframe|a)\b|href=/);
  }
 }
});
