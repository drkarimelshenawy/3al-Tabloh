'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');

for(const directory of ['diagnostics','egypt-market']){
 test(directory+' standalone page uses shared branded header and safe, packaged in-app routes',()=>{
  const html=read(directory+'/index.html');
  const css=read(directory+'/'+(directory==='diagnostics'?'diagnostics.css':'catalog.css'));
  assert.match(html,/class="subpage-brandbar"/);
  assert.match(html,/class="subpage-brand-home" href="\.\.\/index\.html#\/home"/);
  assert.match(html,/src="\.\.\/assets\/logo-horizontal\.png"/);
  assert.match(html,/class="subpage-section-link" href="\.\.\/index\.html#\//);
  assert.match(css,/\.subpage-brandbar\{position:sticky;top:0/);
  assert.match(css,/env\(safe-area-inset-top\)/);
  assert.match(css,/\.subpage-brandbar a:focus-visible/);
  assert.doesNotMatch(html,/src="https:\/\/[^"]+"/);
 });
}
test('diagnostics keeps a visible safety caveat while shortening initial warning text',()=>{
 const html=read('diagnostics/index.html');
 assert.match(html,/دليل مرجعي وليس تشخيصًا/);
 assert.match(html,/الكود وحده لا يثبت تلف قطعة/);
 assert.match(html,/<details><summary>تفاصيل المصدر وحدود الدقة<\/summary>/);
 assert.match(html,/لم تُراجع جميع الأكواد/);
 assert.match(html,/href="\.\.\/index\.html#\/maintenance"/);
 assert.match(html,/id="q"/);
});
test('Egypt directory preserves exact research-only disclaimer and valid style cache version',()=>{
 const html=read('egypt-market/index.html'),sw=read('sw.js');
 assert.match(html,/ليس قائمة بيع حديثة/);
 assert.match(html,/جداول صيانة معتمدة/);
 assert.match(html,/href="catalog\.css\?v=2"/);
 assert.ok(sw.includes("'./egypt-market/catalog.css?v=2'"));
});
