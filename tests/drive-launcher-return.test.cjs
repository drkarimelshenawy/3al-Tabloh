const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');

test('AutoHome status follows the newest Android response after returning from Settings',async()=>{
 const source=fs.readFileSync('cockpit/drive-launcher.js','utf8'),calls=[],world={},events=()=>new EventTarget();
 const panel=events(),action=events(),refresh=events(),status={};
 panel.querySelector=s=>({'[data-drive-status]':status,'[data-drive-open]':action,'[data-drive-refresh]':refresh})[s];
 const doc=events();doc.documentElement={lang:'en'};doc.visibilityState='visible';doc.getElementById=()=>panel;
 const rootEvents=events(),timers=new Map();let next=0,opened=0;
 Object.assign(world,{document:doc,Capacitor:{isNativePlatform:()=>true},TablohDriveNative:{plugin:()=>({
  status:()=>new Promise(resolve=>calls.push(resolve)),
  openHomeSettings:async()=>{opened++},
 })},confirm:()=>true,addEventListener:rootEvents.addEventListener.bind(rootEvents),setTimeout:f=>{timers.set(++next,f);return next},clearTimeout:n=>timers.delete(n)});
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 vm.runInNewContext(source,world);
 doc.dispatchEvent(new Event('DOMContentLoaded'));
 refresh.dispatchEvent(new Event('click'));
 assert.equal(calls.length,2);
 calls[1]({isDefault:true}); await flush();
 calls[0]({isDefault:false});await flush();
 assert.match(status.textContent,/currently the selected/);
 action.dispatchEvent(new Event('click'));await flush();
 assert.equal(opened,1);
 doc.dispatchEvent(new Event('visibilitychange'));rootEvents.dispatchEvent(new Event('focus'));
 assert.equal(timers.size,1,'coalesce Android focus and visibility');
 [...timers.values()][0]();
 calls[2]({isDefault:false}); await flush();
 assert.match(status.textContent,/Choose.*device HOME settings/);
});
