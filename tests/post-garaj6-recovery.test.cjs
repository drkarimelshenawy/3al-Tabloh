'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(p,'utf8');
test('civil date input normalizes Arabic, Persian, ISO and unpadded dates without accepting impossible dates',()=>{
 const s=read('src/app/01-foundation-routing.part'),ctx={Date};
 vm.runInNewContext(s.slice(s.indexOf('function arabicDigitsToAscii('),s.indexOf('function bindUniversalDates(')),ctx);
 for(const [input,expected] of [['08122022','2022-12-08'],['8/12/2022','2022-12-08'],['٠٨/١٢/٢٠٢٢','2022-12-08'],['۰۸/۱۲/۲۰۲۲','2022-12-08'],['2022-12-08','2022-12-08'],['29/2/2024','2024-02-29'],['1/1/1999','1999-01-01']])assert.equal(ctx.normalizeFlexibleDate(input),expected,input);
 for(const input of ['31/04/2026','29/02/2026','00/12/2026','1/13/2026','55666698',''])assert.equal(ctx.normalizeFlexibleDate(input),null,input);
 const dates=read('src/app/07-backup-and-drive.part');assert.match(dates,/calendar\.append\(el\)/);assert.match(dates,/text\.setCustomValidity/);assert.match(dates,/el\.value=valid\?iso:''/);
});
test('garage and initial setup share progressive catalogue controls without disabling stored fields',()=>{
 const source=read('src/app/04-maintenance-ui.part'),ui=read('assets/garaj-ui.js');
 assert.match(source,/if\(!edit\)\{const wizard=prepareGarageWizard\(form\)/);
 assert.match(source,/steps\[4\]\.append\(d\)/);
 assert.match(source,/form\.prepend\(progress,\.\.\.steps\)/);
 assert.match(source,/back\.onclick=\(\)=>show\(current-1\)/);
 assert.match(ui,/stages\[0\]\.append\(tabs\);stages\[1\]\.prepend\(body\);stages\[2\]\.prepend\(models\)/);
 assert.match(ui,/rows\.slice\(0,brandLimit\)/);
});
test('driver scheduler controls are consolidated into notification settings',()=>{
 const drivers=read('src/app/06-install-and-settings.part'),settings=read('src/app/05-vehicle-profile.part');
 assert.doesNotMatch(drivers,/id="g3Background"/);
 assert.match(settings,/id="g3Background"/);
 assert.match(settings,/saveSetting\('driverBackgroundReminders',scheduler\.checked\)/);
 assert.match(settings,/nativeQueue\.status\(\)/);
 assert.match(read('assets/garaj-pro-ui.js'),/function bindDocFields/);
});
