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

test('AutoHome setup waits for its intro and never requests a permission before a user choice',async()=>{
 const source=fs.readFileSync('cockpit/drive-launcher.js','utf8'),calls=[],saved=new Map(),session=new Map();
 class Node extends EventTarget{
  constructor(){super();this.children=[];this.attrs={};this.dataset={};this.open=false}
  append(...nodes){this.children.push(...nodes)}
  setAttribute(k,v){this.attrs[k]=v}
  showModal(){this.open=true}
  close(){this.open=false;this.dispatchEvent(new Event('close'))}
 }
 const doc=new Node(),panel=new Node(),action=new Node(),refresh=new Node(),status=new Node(),inside=new Node();
 doc.body=new Node();doc.body.dataset.runtime='autohome';
 doc.documentElement={lang:'en',dataset:{cockpitIntro:'playing'}};doc.visibilityState='visible';
 doc.createElement=()=>new Node();
 doc.getElementById=id=>id==='driveLauncherPanel'?panel:null;
 doc.querySelector=selector=>selector==='dialog[open]'?doc.body.children.find(n=>n.open):null;
 panel.querySelector=s=>({'[data-drive-status]':status,'[data-drive-open]':action,'[data-drive-refresh]':refresh,'.config-inside':inside})[s];
 const timers=[];
 const bridge={
  status:async()=>({isDefault:false}), shortcutSetupStatus:async()=>({pinSupported:true,notificationsAllowed:false}),
  openHomeSettings:async()=>{calls.push('settings')},pinCockpitShortcut:async v=>{calls.push(v.mode);return {requested:true}},
  requestLauncherRole:async()=>{calls.push('home');return {isDefault:false}},
  requestLauncherNotifications:async()=>{calls.push('notifications');return {allowed:false}},
 };
 const world={document:doc,Capacitor:{isNativePlatform:()=>true},TablohDriveNative:{plugin:()=>bridge},
  localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
  sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)},addEventListener(){},
  setTimeout:f=>{timers.push(f);return timers.length},clearTimeout(){}};
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 const click=n=>n.dispatchEvent(new Event('click'));
 vm.runInNewContext(source,world);
 doc.dispatchEvent(new Event('DOMContentLoaded'));
 timers.forEach(f=>f());
 assert.equal(doc.body.children.length,0);
 doc.documentElement.dataset.cockpitIntro='done';doc.dispatchEvent(new Event('tabloh-startup-complete'));await tick();
 const dialog=doc.body.children[0];
 assert.equal(dialog.open,true);assert.deepEqual(calls,[]);
 click(dialog.children[3]);await tick();assert.deepEqual(calls,['notifications']);
 click(dialog.children[0].children[1]);await tick();assert.equal(dialog.open,false);
 doc.dispatchEvent(new Event('tabloh-startup-complete'));assert.equal(dialog.open,false);
 panel.open=true;panel.dispatchEvent(new Event('toggle'));await tick();click(inside.children[0]);await tick();
 assert.deepEqual(calls,['notifications','autohome']);
 doc.body.dataset.runtime='drive';panel.dispatchEvent(new Event('toggle'));await tick();click(inside.children[0]);await tick();
 assert.deepEqual(calls,['notifications','autohome','drive']);
 assert.equal(saved.size,0,'skip is not a permanent dismissal');
 click(inside.children[1]);assert.equal(dialog.open,true,'settings remain available after skip');
 click(dialog.children.at(-1));assert.equal(dialog.open,false);
 assert.equal(saved.get('3al-tabloh:autohome:setup:v1'),'never');
 click(inside.children[1]);assert.equal(dialog.open,true,'manual setup remains available after never remind');
 click(dialog.children[0].children[1]);
 doc.body.dataset.drivingSafety='active';click(inside.children[0]);await tick();
 assert.deepEqual(calls,['notifications','autohome','drive']);
});
