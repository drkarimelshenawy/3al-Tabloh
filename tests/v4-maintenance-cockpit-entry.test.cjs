'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('tools are relocated out of maintenance without dropping any route',()=>{
 const m=fs.readFileSync('src/app/04-maintenance-ui.part','utf8'),p=fs.readFileSync('src/app/05-vehicle-profile.part','utf8'),d=fs.readFileSync('src/app/02-alerts-and-drawer.part','utf8');
 assert.doesNotMatch(m,/class="maint-tools-disclosure"/);
 assert.match(m,/href="#\/tools"/);
 assert.ok(p.includes('href="#/module/diagnostics"'));
 for(const route of ['roadside','trips'])assert.ok(p.includes("['"+route+"'"));
 assert.match(fs.readFileSync('diagnostics/index.html','utf8'),/module\/cockpit\?garage=1/);
 assert.match(d,/row\('tools'/);
 assert.match(p,/class="pg7-report-links"/);
});