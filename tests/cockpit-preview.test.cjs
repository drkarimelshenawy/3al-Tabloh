'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const api=require('../cockpit/cockpit.js');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('isolated cockpit has six actual selectable layouts and palettes',()=>{
 assert.equal(api.LAYOUTS.length,6);assert.equal(new Set(api.LAYOUTS).size,6);
 assert.equal(api.PALETTES.length,6);assert.equal(new Set(api.PALETTES).size,6);
 for(const layout of api.LAYOUTS)assert.match(read('cockpit/cockpit.css'),new RegExp('data-layout="'+layout+'"'));
});
test('unknown preferences and untrusted shortcuts fail closed',()=>{
 const cfg=api.normalize({layout:'evil',palette:'file:///secret',clock24:'false',shortcuts:['home','javascript:alert(1)','home','trips']});
 assert.equal(cfg.layout,'panorama');assert.equal(cfg.palette,'ocean');assert.equal(cfg.clock24,true);
 assert.equal(cfg.shortcuts.length,4);assert.equal(new Set(cfg.shortcuts).size,4);
 assert.ok(cfg.shortcuts.every(x=>api.LINKS.some(y=>y.id===x)));
 for(const link of api.LINKS)assert.match(link.href,/^\.\.\/(?:index\.html#\/|[a-z-]+\/index\.html)/);
});
test('preferences are isolated; corrupted localStorage is harmless',()=>{
 const store=new Map();const s={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
 assert.equal(api.save(s,{layout:'retro',shortcuts:['trips','home']}),true);
 const cfg=api.read(s);assert.equal(cfg.layout,'retro');assert.equal(cfg.shortcuts.length,4);
 assert.deepEqual([...store.keys()],[api.KEY]);assert.equal(api.KEY.includes('3al-tabloh:cockpit:'),true);
 s.setItem(api.KEY,'{broken');assert.equal(api.read(s).layout,'panorama');
 assert.equal(api.save({setItem:()=>{throw Error('blocked')}},{}),false);
});
test('cockpit preview has no fake OBD, Android Auto or background network connection',()=>{
 const script=read('cockpit/cockpit.js'),html=read('cockpit/index.html');
 for(const pattern of [/fetch\s*\(/,/XMLHttpRequest/,/WebSocket/,/indexedDB/,/navigator\.bluetooth/,/OBD.*connect/]){
  assert.doesNotMatch(script,pattern);
 }
 assert.match(html,/غير متصل بحساسات السيارة/);
 // Drive Mode is in-app, while AutoHome is a user-selected Android HOME.
 // Neither experience claims to implement Android Auto.
 assert.match(html,/3al-Tabloh Drive Mode داخل التطبيق/);
 assert.match(html,/3al-Tabloh AutoHome كلانشر اختياري/);
 assert.match(html,/مش Android Auto/);
 assert.doesNotMatch(html,/<script[^>]*src=["']https?:/);
});
test('cockpit URLs are wired into Pages and PWA offline shell',()=>{
 const sw=read('sw.js'),pub=read('scripts/build-pages.cjs'),app=read('assets/app.js');
 const html=read('cockpit/index.html');
 const css=html.match(/href="(cockpit\.css\?v=\d+)"/)?.[1];
 const js=html.match(/src="(cockpit\.js\?v=\d+)"/)?.[1];
 assert.ok(css&&js,'cockpit entry includes versioned JS and CSS');
 for(const f of ['cockpit/index.html','cockpit/'+css,'cockpit/'+js])assert.ok(sw.includes(f),f);
 assert.match(pub,/'cockpit'/);assert.match(sw,/isCockpit/);
 assert.match(app,/href="#\/module\/cockpit\?panel=autohome"[^>]*data-managed-section="autohome"/);
});
