'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');

test('Studio profile wins over automatic appearance until removed; moving never applies adaptive appearance',()=>{
 const source=read('cockpit/cockpit-theme-picker.js');
 const hook="if(d.readyState!=='loading')init();";
 assert.equal(source.split(hook).length,2);
 const document={readyState:'loading',body:{dataset:{}},addEventListener(){},dispatchEvent(){}};
 let profile={tokens:{},appearance:{}};
 const ctx={document,Date,addEventListener(){},dispatchEvent(){},requestAnimationFrame(){},Event,CustomEvent:class{},TablohAppearanceRuntime:{current:()=>profile,shell:()=> 'signature',gauge:()=> 'orbit',paint(){}}};
 vm.runInNewContext(source.replace(hook,`
   global.probe=(kmh)=>{
     currentMode='drive';prefs={theme:'original',gauge:'theme'};
     adaptive={source:'system'};latestSpeed={source:'gps',kmh,timestamp:Date.now()};
     apply();refreshAdaptive();
   };
 `),Object.assign(ctx,{matchMedia:()=>({matches:true})}));
 ctx.probe(0);assert.equal(document.body.dataset.cockpitTheme,'signature');
 profile=null;
 ctx.probe(20);assert.equal(document.body.dataset.cockpitTheme,undefined);
 ctx.probe(0);assert.equal(document.body.dataset.cockpitTheme,'night-gt');
});
test('target HTML, linked offline URLs and package cache revision stay coordinated',()=>{
 const sw=read('sw.js'), core=vm.runInNewContext(sw.match(/^const CORE=(\[[^\n]*\]);/m)[1]);
 assert.equal(new Set(core).size,core.length);
 assert.ok(sw.includes('r'+JSON.parse(read('package.json')).cacheRevision+"',PREFIX"));
 for(const url of ['./assets/trip-session.js?v=6','./cockpit/approved-favorite-arc.js?v=2','./design-studio/index.html','./intelligence/core.js?v=2','./intelligence/cockpit-health.js'])assert.ok(core.includes(url),url);
 for(const url of ['./assets/trip-session.js?v=5','./cockpit/approved-favorite-arc.js?v=1'])assert.ok(!core.includes(url),url);
 assert.ok(read('index.html').includes('assets/trip-session.js?v=6'));
 assert.ok(read('index.html').includes('design-studio/appearance-integration.js'));
 assert.ok(read('cockpit/index.html').includes('approved-favorite-arc.js?v=2'));
});
