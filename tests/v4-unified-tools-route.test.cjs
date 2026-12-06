'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');

test('unified app routes #/tools to a real functional hub',()=>{
 const routing=read('src/app/01-foundation-routing.part');
 const source=read('src/app/05-vehicle-profile.part');
 const drawer=read('src/app/02-alerts-and-drawer.part');
 const combined=read('assets/app.js');
 assert.ok(routing.includes("if(root==='tools')return await (parts[1]==='assistant'?openWorkshopAssistant():vehicleToolsHub());"));
 assert.ok(source.includes('async function vehicleToolsHub()'));
 assert.ok(drawer.includes("row('tools',"));
 assert.ok(drawer.includes("'attachments','tools'].includes(a)"));
 assert.match(source,/<a href="#\/module\/diagnostics" class="tools-primary">/);
 for(const key of ['diagnostics?panel=codes','egypt-market','trips','roadside'])assert.ok(source.includes("['"+key+"'"));
 assert.match(routing,/panel'\)==='codes'\?'#obd-reference'/);
 assert.match(read('diagnostics/index.html'),/href="..\/index.html#\/module\/cockpit\?garage=1"/);
 assert.ok(combined.includes("if(root==='tools')return await (parts[1]==='assistant'?openWorkshopAssistant():vehicleToolsHub());"));
});

test('tools hub has responsive CSS and identical checked-in bundle',()=>{
 const css=read('assets/app.css');
 assert.ok(css.includes('.vehicle-tools-hub{'));
 assert.ok(css.includes('.tools-primary{'));
 assert.ok(css.includes('.tools-secondary-grid{'));
 assert.ok(css.includes('@media(max-width:390px){.vehicle-tools-hub'));
 const paths=['01-foundation-routing','02-alerts-and-drawer','03-access-and-vehicles',
 '04-maintenance-ui','05-vehicle-profile','06-install-and-settings',
 '07-backup-and-drive','08-service-workflows','09-reports-and-boot'];
 assert.equal(read('assets/app.js'),paths.map(x=>read('src/app/'+x+'.part')).join(''));
});
