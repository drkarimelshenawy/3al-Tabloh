'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('assets/app.css','utf8');
test('main pages use document scrolling, not a non-scrolling overflow container',()=>{
 const rules=[...css.matchAll(/(?:^|\n)\.screen\{([^}]+)\}/g)].map(m=>m[1]);
 const root=rules.find(r=>r.includes('height:auto!important'));
 assert.ok(root);
 assert.match(root,/overflow:visible!important/);
 assert.match(root,/overflow-x:clip!important/);
 assert.match(root,/overflow-y:visible!important/);
 assert.match(root,/overscroll-behavior-y:auto!important/);
 assert.doesNotMatch(root,/overflow-x:hidden/);
 assert.match(rules.at(-1),/overscroll-behavior-y:auto/);
 assert.doesNotMatch(rules.at(-1),/overscroll-behavior-y:contain/);
 assert.match(css,/body\{height:auto!important;min-height:100%;overflow:visible!important/);
});
test('modal sheets retain local scrolling while background is locked',()=>{
 assert.match(css,/body\.sheet-open\{position:fixed!important;[^}]+overflow:hidden!important/);
 assert.match(css,/\.sheet-shade\.open\{touch-action:auto;overscroll-behavior:none\}/);
 assert.doesNotMatch(css,/\.sheet-shade\.open\{touch-action:none/);
 assert.match(css,/\.bottom-sheet\{touch-action:pan-y;overscroll-behavior-y:contain!important/);
});

test('app frame owns its chrome separately from the bounded page scroll area',()=>{
 const source=fs.readFileSync('src/app/02-alerts-and-drawer.part','utf8');
 assert.match(source,/frame\.append\(header,screen,nav\)/);
 assert.match(source,/screen\.classList\.add\('app-scroll'\)/);
 assert.match(source,/mountFixedAppFrame\(\);document\.querySelectorAll/);
 assert.match(css,/grid-template-rows:auto minmax\(0,1fr\) auto/);
 assert.match(css,/#app>\.app-frame>\.screen\.app-scroll\{[^}]+min-height:0!important[^}]+overflow-y:auto!important/);
 assert.match(css,/#app>\.app-frame>\.app-header\{[^}]+position:relative!important/);
 assert.match(css,/#app>\.app-frame>nav\{[^}]+position:relative!important/);
 for(const side of ['top','bottom','left','right'])assert.ok(css.includes('--safe-area-inset-'+side));
 assert.equal(JSON.parse(fs.readFileSync('capacitor.config.json','utf8')).plugins.SystemBars.insetsHandling,'css');
});
