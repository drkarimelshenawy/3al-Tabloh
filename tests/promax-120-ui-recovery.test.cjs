'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
const C=require('../design-studio/core.js');

assert.strictEqual(C.featured.length,12,'featured theme count');
for(const theme of C.featured){
 assert.ok(C.composition('drive',theme),'drive composition '+theme);
 assert.ok(C.composition('autohome',theme),'autohome composition '+theme);
}
assert.ok(new Set(C.featured.map(t=>C.composition('drive',t).layout)).size>=4,'drive themes must change geometry');
assert.ok(new Set(C.featured.map(t=>C.composition('autohome',t).layout)).size>=5,'autohome themes must change geometry');
assert.deepStrictEqual(C.views('sedan'),['side','three-quarter']);
assert.deepStrictEqual(C.views('motorcycle'),['three-quarter']);
assert.deepStrictEqual(C.views('hatchback'),['side']);

const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const settings=read('cockpit/drive-settings-deck.css');
const responsive=read('cockpit/drive-responsive.css');
const precision=read('cockpit/precision-ui.css');
const live=read('cockpit/live-design.js');
const studio=read('design-studio/premium.css');

assert.match(settings,/z-index:5000!important/,'settings must stay above map controls');
assert.match(precision,/isolation:isolate/,'map card must own its stacking context');
assert.match(responsive,/max-height:100dvh;overflow:hidden/,'drive must not become a scrolling page');
assert.match(precision,/tabloh-runtime-brand/,'Tabloh identity must be present');
assert.match(live,/studio\.composition\?\./,'theme selection must apply a composition');
assert.match(live,/ع التابلوه الأصلي/,'original design recovery must remain visible');
assert.match(studio,/studio-advanced-open/,'developer tools must be gated');
assert.match(studio,/production Garage vehicle authoritative/,'generic vehicle controls must stay advanced');

console.log('promax-120-ui-recovery: ok');
