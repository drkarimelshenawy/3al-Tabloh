'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const names=['ducati','ktm','suzuki','bmw','vespa','honda'];
test('six source-attributed trademark marks are bundled as SVG for offline preview',()=>{
 const source=fs.readFileSync(path.join(root,'assets/brand-logos.js'),'utf8');
 const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 for(const name of names){
  const relative='assets/motorcycle-brand-logos/'+name+'.svg';
  const svg=fs.readFileSync(path.join(root,relative),'utf8');
  assert.match(svg,/^<svg\b/);
  assert.match(svg,/<title>[^<]+<\/title>/);
  assert.ok(!/<script\b/i.test(svg));
  assert.ok(sw.includes("'./"+relative+"'"),name+' must be cached');
 }
 assert.match(source,/const motorcycleMarks=Object\.freeze/);
 assert.match(source,/assets\/motorcycle-brand-logos/);
 assert.match(source,/has-motorcycle-logo/);
});

test('Honda logo is an actual local SVG mapped for English and Arabic brand names',()=>{
 const source=fs.readFileSync(path.join(root,'assets/brand-logos.js'),'utf8');
 const svg=fs.readFileSync(path.join(root,'assets/motorcycle-brand-logos/honda.svg'),'utf8');
 assert.match(source,/honda:'honda',هوندا:'honda'/);
 assert.ok(svg.includes('<title>Honda</title>'));
 assert.ok(!svg.includes('<script') && !svg.includes('<foreignObject'));
});
