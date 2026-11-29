'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('smart maintenance uses one compact toggle and separate information/settings sheets',()=>{
 const ui=fs.readFileSync('assets/smart-maintenance-ui.js','utf8');
 for(const id of ['smartToggle','smartInfo','smartSettings','smartConditions','smartConfigure'])assert.ok(ui.includes('id="'+id+'"'));
 assert.match(ui,/class="pg7-smart-row"/);
 assert.match(ui,/<template id="smartInfoContent">/);
 assert.match(ui,/<template id="smartSettingsContent">/);
 assert.match(ui,/saveConfig\(\{\.\.\.old,conditions:/);
 assert.match(ui,/showManager\(ctx\)/);
});