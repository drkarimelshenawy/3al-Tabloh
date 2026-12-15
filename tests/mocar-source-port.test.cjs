'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),themes=require('../cockpit/mocar-themes.js');
const cockpit=require('../cockpit/cockpit.js'),obd=require('../diagnostics/obd-pid-core.js');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('exactly six source-derived MoCar 40.43 theme metadata entries are isolated',()=>{
 assert.deepEqual(themes.THEMES.map(x=>x.id),['main','drive','circle','garage','modes','tesla']);
 assert.equal(themes.THEMES.find(x=>x.id==='garage').road,true);
 assert.equal(themes.THEMES.find(x=>x.id==='drive').accent,'#FFB300');
 assert.equal(themes.THEMES.find(x=>x.id==='circle').carWidth,90);
 assert.equal(themes.THEMES.find(x=>x.id==='tesla').carWidth,280);
 assert.equal(themes.validTheme('http://mocar.example/'),false);
 assert.equal(cockpit.normalize({sourceTheme:'garage'}).sourceTheme,'garage');
 assert.equal(cockpit.normalize({sourceTheme:'javascript:alert(1)'}).sourceTheme,'none');
});
test('source theme previews are bundled but never use network/credentials',()=>{
 const img=fs.readFileSync(path.join(root,'cockpit/mocar-theme-previews.webp'));
 assert.equal(img.subarray(0,4).toString('ascii'),'RIFF');
 assert.equal(img.subarray(8,12).toString('ascii'),'WEBP');
 assert.ok(img.length>1500&&img.length<18000);
 assert.match(read('cockpit/index.html'),/mocar-themes\.js\?v=1/);
 assert.match(read('sw.js'),/mocar-theme-previews\.webp/);
 assert.doesNotMatch(read('cockpit/mocar-themes.js'),/fetch\(|XMLHttpRequest|https?:\/\/|token|password/);
});
test('only Mode 01 read-only PID commands are permitted',()=>{
 assert.equal(obd.command('0D'),'010D');
 assert.equal(obd.command('0C'),'010C');
 for(const pid of ['03','FF','00','ATZ','0d','0104','0400','04\rATZ',''])assert.throws(()=>obd.command(pid));
 assert.deepEqual(Object.keys(obd.PIDS).sort(),['04','05','06','07','08','09','0A','0B','0C','0D','0E','0F','10','11','14','1F','2F','33','42','45','46','49','5C','5E'].sort());
 for(const pid of Object.keys(obd.PIDS))assert.equal(obd.command(pid),'01'+pid);
});
test('ELM327 read-only parser handles genuine hex responses, never invents unavailable values',()=>{
 assert.deepEqual({...obd.decode('0C','01 0C\r41 0C 1A F8\r>')},{pid:'0C',metric:'rpm',value:1726,unit:'rpm',source:'obd-mode01-response'});
 assert.equal(obd.decode('0D','7E8 03 41 0D 5A\r>').value,90);
 assert.equal(obd.decode('0D','18 DA F1 10 03 41 0D 5A 00 00 00 00').value,90);
 assert.equal(obd.decode('0D','7E8 02 41 0D 5A'),null);
 assert.equal(obd.decode('0D','7E8 06 41 11 41 0D 5A 00'),null);
 assert.equal(obd.decode('05','41057B').value,83);
 assert.equal(obd.decode('42','414236B0').value,14);
 assert.equal(obd.decode('11','4111FF').value,100);
 for(const x of ['NO DATA','SEARCHING...','41 0D','7F 01 12','',null]){
  if(x===null)assert.throws(()=>obd.decode('0D',x));
  else assert.equal(obd.decode('0D',x),null);
 }
});
test('original user data stores/old app bundle remain untouched by source themes',()=>{
 const html=read('cockpit/index.html'),source=read('cockpit/mocar-themes.js'),pid=read('diagnostics/obd-pid-core.js');
 assert.doesNotMatch(source+pid,/indexedDB|localStorage|https?:\/\/|WebSocket|XMLHttpRequest/);
 assert.match(html,/مراجِع|مرجعية|مستخرجة/);
 assert.match(read('package.json'),/diagnostics\/obd-pid-core.js/);
});
