'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('every original icon extension is bundled and cached',()=>{const sw=fs.readFileSync('sw.js','utf8');for(const n of fs.readdirSync('assets/garaj-pro/icons-v4')){assert.match(n,/^[a-z-]+\.svg$/);assert.ok(sw.includes('./assets/garaj-pro/icons-v4/'+n));assert.match(fs.readFileSync('assets/garaj-pro/icons-v4/'+n,'utf8'),/^<svg xmlns=/)}});
test('unified semantic icons share the outline family while protected artwork stays available',()=>{
 const ctx={};ctx.globalThis=ctx;
 vm.runInNewContext(fs.readFileSync('assets/garaj-pro-ui.js','utf8'),ctx);
 const ui=ctx.TablohGarajProUI;
 const glyphs=Object.entries({home:'home',maintenance:'nextservice',save:'save'}).map(([key,glyph])=>{
  const svg=ui.semanticIcon(key);
  assert.match(svg,new RegExp('^<svg [^>]*data-icon="'+glyph+'"'));
  assert.match(svg,/fill="none" stroke="currentColor" stroke-width="1\.7"/);
  return svg.slice(svg.indexOf('<g '));
 });
 assert.equal(new Set(glyphs).size,3);
 assert.match(ui.img('fuel'),/<img [^>]*src="assets\/garaj-pro\/icons\/fuel\.png"/);
});
test('main nav, notification, refuel and standalone nav use pictorial assets',()=>{for(const p of ['01-foundation-routing','02-alerts-and-drawer','08-service-workflows'])assert.match(fs.readFileSync('src/app/'+p+'.part','utf8'),/TablohGarajProUI.semanticIcon/);assert.match(fs.readFileSync('assets/module-shell.js','utf8'),/module-semantic-icon/)});

test('unknown icon inputs cannot construct arbitrary URLs or attributes',()=>{
 const ctx={};ctx.globalThis=ctx;
 vm.runInNewContext(fs.readFileSync('assets/garaj-pro-ui.js','utf8'),ctx);
 const ui=ctx.TablohGarajProUI;
 const fallback=ui.semanticIcon('other');
 assert.match(fallback,/^<svg [^>]*data-icon="other"/);
 assert.doesNotMatch(fallback,/\b(?:href|src|on\w+)\s*=|<image\b/i);
 for(const unknown of ['../bad" data-extra="x','__proto__','constructor','https://example.test/icon.svg']){
  assert.equal(ui.semanticIcon(unknown),fallback);
 }
});
