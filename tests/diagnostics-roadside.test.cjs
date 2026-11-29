'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..'),core=require('../diagnostics/catalog-core.js');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const reference=JSON.parse(read('diagnostics/codes.json'));
test('complete OBDex reference must be CC0, unique, correct format and explicitly unverified individually',()=>{
 const rows=core.validate(reference);assert.equal(rows.length,9533);
 assert.equal(new Set(rows.map(x=>x[0])).size,9533);
});
test('read-only search prioritizes exact code and supports case-insensitive English terms',()=>{
 const rows=core.prepare(core.validate(reference));
 const exact=core.search(rows,'  p0420  ');assert.ok(exact.items.length>=1);assert.equal(exact.items[0].code,'P0420');
 const q=core.search(rows,'sensor');assert.ok(q.total>=1);assert.ok(q.items.some(x=>x.description.toLowerCase().includes('sensor')));
 const no=core.search(rows,'x');assert.equal(no.needsQuery,true);assert.equal(no.items.length,0);
});
test('system filter restricts codes and limits visible result count',()=>{
 const rows=core.prepare(core.validate(reference));
 for(const system of ['P','B','C','U']){const result=core.search(rows,'00',system,7);assert.ok(result.items.length<=7);assert.ok(result.items.every(x=>x.system===system));}
 assert.equal(core.search(rows,'00','all',50).items.length,50);
 assert.equal(core.search(rows,'00','WRONG').total,core.search(rows,'00','all').total);
});
test('invalid, duplicate or misleadingly marked catalogs fail closed',()=>{
 assert.throws(()=>core.validate({...reference,verified_individually:true}));
 assert.throws(()=>core.validate({...reference,count:777}));
 const damaged={...reference,codes:reference.codes.map(x=>x.slice())};damaged.codes[1][0]=damaged.codes[0][0];assert.throws(()=>core.validate(damaged));
});
test('diagnostics is offline, no ECU connection/storage, and uses DOM text instead of HTML injection',()=>{
 const ui=read('diagnostics/diagnostics.js'),logic=read('diagnostics/catalog-core.js'),html=read('diagnostics/index.html');
 assert.doesNotMatch(ui,/navigator\.bluetooth|serial\.requestPort|localStorage|indexedDB|WebSocket|\.innerHTML\s*=/);
 assert.doesNotMatch(logic,/fetch\(|navigator\.bluetooth|localStorage|\.innerHTML\s*=/);
 assert.match(ui,/textContent/);assert.match(html,/تجريبي/);assert.match(html,/لم تُراجع جميع الأكواد/);
 assert.match(html,/data-system="P"/);assert.match(html,/catalog-core\.js/);
});
test('roadside has no unverified towing contacts, geolocation, calls or automatic outbound requests',()=>{
 const html=read('roadside/index.html'),js=read('roadside/roadside.js');
 assert.match(html,/سلطات الطريق والطوارئ المحلية/);
 assert.match(html,/دليل الأوناش من الأرشيف محجوب/);
 assert.doesNotMatch(js,/navigator\.geolocation|navigator\.bluetooth|localStorage|indexedDB|fetch\(|WebSocket|\.innerHTML\s*=|window\.open|location\.href/);
 assert.match(html,/https:\/\/www\.gov\.uk\/guidance/);
 assert.match(html,/https:\/\/www\.nhtsa\.gov/);
});
test('new standalone pages are included in offline install and distribution, with unchanged IDB v6',()=>{
 const sw=read('sw.js'),build=read('scripts/build-pages.cjs'),app=read('assets/app.js');
 for(const f of ['roadside/index.html','roadside/roadside.js','roadside/roadside.css','diagnostics/index.html','diagnostics/catalog-core.js','diagnostics/codes.json'])assert.ok(sw.includes(f),f);
 assert.match(build,/'roadside'/);assert.match(app,/VER=6/);assert.ok(app.includes("APP_VERSION='"+require('../package.json').version+"'"));
 assert.ok(app.includes('href="#/module/roadside"'));
 assert.match(app,/السلامة على الطريق/);
 assert.match(read('roadside/index.html'),/تعطلت السيارة؟/);
});