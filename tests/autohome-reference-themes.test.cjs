'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const {normalize,startAllowed,themeDefaults}=require('../assets/autohome-card-layout.js');
const use=filename=>fs.readFileSync(path.resolve(__dirname,'..',filename),'utf8');
test('reference launchers receive live weather and maintenance defaults without changing the classic layout',()=>{
 const expected={clock:'original',navigation:'weather',media:'original',vehicle:'maintenance'};
 assert.deepEqual(themeDefaults('lounge'),expected);
 assert.deepEqual(themeDefaults('studio'),expected);
 assert.deepEqual(themeDefaults('original'),normalize(null));
 assert.deepEqual(themeDefaults('night-gt'),normalize(null));
 assert.notEqual(themeDefaults('lounge'),themeDefaults('studio'));
});
test('explicit AutoHome card choices and driving safety retain existing behavior',()=>{
 assert.deepEqual(normalize({navigation:'original',media:'parking',vehicle:'prayer'}),{
  clock:'original',navigation:'original',media:'parking',vehicle:'prayer'
 });
 assert.equal(startAllowed({speed:{kmh:50,at:100},now:200}),false);
 assert.equal(startAllowed({guard:'active'}),false);
});
test('Lounge and Studio declare separate reference palettes and scoped markup',()=>{
 const css=use('cockpit/autohome-reference-themes.css');
 const js=use('cockpit/autohome-reference-themes.js');
 assert.match(css,/\[data-cockpit-theme="lounge"\]/);
 assert.match(css,/\[data-cockpit-theme="studio"\]/);
 assert.match(css,/data:image\/svg\+xml/);
 assert.doesNotMatch(css,/\[data-runtime="drive"\]/);
 assert.match(js,/dataset.runtime!=='autohome'/);
 assert.match(js,/tabloh-cockpit-theme-changed/);
});
