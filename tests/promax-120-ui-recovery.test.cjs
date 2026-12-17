'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
const C=require('../design-studio/core.js');

assert.strictEqual(C.featured.length,5,'featured theme count');
for(const theme of C.featured){
 assert.ok(C.composition('drive',theme),'drive composition '+theme);
 assert.ok(C.composition('autohome',theme),'autohome composition '+theme);
}
assert.ok(C.featured.every(t=>C.composition('drive',t).layout===(['obsidian','silver-light','titanium-metal'].includes(t)?t:'hybrid')),'Obsidian has its own map-and-gauge layout without changing older presets');
const {referenceLayouts,originalGrids}=require('../cockpit/pro-autohome-layout.js');
for(const direction of ['tall','wide']){
 const geometries=C.featured.map(theme=>{
  assert.strictEqual(C.composition('autohome',theme).layout,'carmate');
  const grid=originalGrids[theme]||referenceLayouts[theme];
  assert.ok(grid,'autohome runtime grid '+theme);
  const cells=new Set();
  assert.strictEqual(grid[direction].length,7,'seven cards '+theme);
  for(const location of grid[direction]){
   const [top,left,bottom,right]=location.split('/').map(Number);
   assert.ok(top>=1&&left>=1&&bottom<=13&&right<=13&&top<bottom&&left<right,theme+' '+location);
   for(let row=top;row<bottom;row++)for(let col=left;col<right;col++){
    const cell=row+':'+col;
    assert.ok(!cells.has(cell),'overlapping cards '+theme+' '+direction+' '+cell);
    cells.add(cell);
   }
  }
  return JSON.stringify(grid[direction]);
 });
 assert.ok(new Set(geometries).size>=5,'autohome runtime themes must change geometry '+direction);
}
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

