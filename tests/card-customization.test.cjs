'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const H=require('../cockpit/pro-autohome-layout.js'),D=require('../cockpit/pro-layout.js'),E=require('../cockpit/pro-layout-editor.js');
test('card tints accept only named card owners and bounded six-digit colors',()=>{
 assert.deepEqual(H.cardColors({clock:'#AACCEE',map:'url(https://bad.example)',extra:'#111222'}),{clock:'#aaccee'});
 assert.deepEqual(D.cardColors({navigation:'#024680',media:'#AB12CD',vehicle:'red',unknown:'#345678'}),{navigation:'#024680',media:'#ab12cd'});
 assert.deepEqual(D.normalize({layout:'hybrid',colors:{maintenance:'#123456'}}).colors,{maintenance:'#123456'});
});
test('drive draft never mutates a saved color or loses a selected primary size',()=>{
 const initial=D.normalize({layout:'hybrid',emphasis:'map',colors:{media:'#883311'},vehicle:{size:'wide',slot:'end'}});
 const edit=E.copy(initial);edit.colors.media='#993311';edit.vehicle.size='compact';
 assert.equal(initial.colors.media,'#883311');assert.equal(initial.vehicle.size,'wide');
 assert.equal(edit.emphasis,'map');
});
test('larger map preserves the first row in portrait and a dedicated cluster in landscape',()=>{
 const layout=D.normalize({layout:'hybrid',emphasis:'map'});
 assert.match(D.plan(layout).areas,/^"navigation navigation navigation navigation" "cluster/);
 assert.match(D.plan(layout,{wide:true}).areas,/^"navigation navigation navigation cluster"/);
 assert.match(D.plan(layout).tracks,/^minmax\(220px,2fr\)/);
 assert.match(D.plan({layout:'on-the-road',emphasis:'speed'},{wide:true}).columns,/32%/);
});
test('AutoHome rejects overlapping moves and preserves a full-width portrait map',()=>{
 const grid=H.identityGrid('titanium','tall');
 assert.equal(H.resizeGrid(grid,'tall','clock',grid[4]),null);
 assert.equal(H.resizeGrid(grid,'tall','map','5/1/9/10'),null);
 assert.ok(H.swapGrid(grid,'tall','clock','vehicle'));
});
