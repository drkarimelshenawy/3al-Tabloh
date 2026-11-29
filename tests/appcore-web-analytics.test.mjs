import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../assets/telemetry.js',import.meta.url),'utf8');
function run(origin){
 const scripts=[],jobs=[],store=new Map(),window={addEventListener(){}};
 const document={readyState:'complete',documentElement:{lang:'ar'},head:{appendChild(s){scripts.push(s.src)}},createElement(){return {}},addEventListener(){}};
 const ctx={window,document,location:{origin,search:''},navigator:{onLine:true},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},URLSearchParams,URL,matchMedia:()=>({matches:false}),setTimeout:fn=>jobs.push(fn)};
 vm.runInNewContext(source,ctx);jobs.forEach(fn=>fn());assert.ok(window.TablohTelemetry);return {scripts,window};
}
test('canonical web origin uses verified AppCore Web stream; no previous tracking ID',()=>{
 const {scripts,window}=run('https://al-tabloh.web.app');
 assert.ok(scripts.includes('https://www.googletagmanager.com/gtag/js?id=G-6VGR8KB5PE'));
 assert.equal(window.dataLayer.find(a=>a[0]==='config')[1],'G-6VGR8KB5PE');
 assert.ok(!source.includes('G-CJ63RLCSKS'));
});
test('preview and native origins do not load production telemetry',()=>{
 for(const origin of ['https://al-tabloh--appcore-preview-6e7b7t0u.web.app','https://localhost','capacitor://localhost','https://example.invalid']){
  const {scripts,window}=run(origin);assert.equal(scripts.length,0);assert.equal(window.TablohTelemetry.event('vehicle_added',{}),false);
 }
});
