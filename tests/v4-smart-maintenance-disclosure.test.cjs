'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ui=fs.readFileSync(path.join(__dirname,'../assets/smart-maintenance-ui.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../assets/smart-maintenance.css'),'utf8');
test('smart maintenance settings remain real controls inside accessible disclosure',()=>{
  for(const id of ['smartToggle','smartConditions','smartConfigure']) assert.match(ui,new RegExp('id="'+id+'"'));
  assert.match(ui,/<details class="smart-more">/);
  assert.match(ui,/<summary>\$\{tr\(ar,'ظروف التشغيل وضبط البنود','Conditions & schedules'\)\}<\/summary>/);
  assert.match(ui,/<\/details><\/div><\/section>/);
  assert.match(css,/\.smart-more>summary:focus-visible/);
  assert.match(css,/min-height:44px/);
  assert.match(css,/@media\(max-width:370px\)/);
});
