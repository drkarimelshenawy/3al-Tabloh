'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {selectLiveSession}=require('../cockpit/smart-media.js');
const {pickNavigation,lines}=require('../cockpit/integration-live.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const spotify={id:'sp',packageName:'com.spotify.music',playing:true};
const youtube={id:'yt',packageName:'com.google.android.youtube',playing:false,paused:true};
test('legacy empty local preference does not suppress real external playback',()=>{
 assert.equal(selectLiveSession([youtube,spotify],{mode:'local'},null),spotify);
 assert.equal(selectLiveSession([youtube],{mode:'auto'},null),youtube);
});
test('explicit fixed provider and exact active session identity remain respected',()=>{
 assert.equal(selectLiveSession([youtube,spotify],{mode:'fixed',defaultApp:youtube.packageName},null),youtube);
 assert.equal(selectLiveSession([spotify],{mode:'fixed',defaultApp:youtube.packageName},null),null);
 const other={...spotify,id:'sp2'};
 assert.equal(selectLiveSession([other,spotify],{mode:'auto'},'sp'),spotify);
});
test('self and malformed media sessions cannot be used',()=>{
 assert.equal(selectLiveSession([null,{}, {...spotify,packageName:'com.altabloh.app'}],{},null),null);
});
test('navigation displays only actual nonempty provider notification text',()=>{
 const maps={packageName:'com.google.android.apps.maps',title:'Head east',text:'Arrive 12:03 AM',bigText:'Head east',postedAt:20};
 const waze={packageName:'com.waze',text:'Turn left',postedAt:30};
 assert.equal(pickNavigation([maps,waze],maps.packageName),maps);
 assert.equal(pickNavigation([maps,waze],''),waze);
 assert.equal(pickNavigation([{packageName:'com.whatsapp',text:'private'}, {packageName:'com.waze',title:' '}],''),null);
 assert.deepEqual(lines(maps),['Head east','Arrive 12:03 AM']);
 assert.deepEqual(lines(null),[]);
});
test('live and lab leases do not revoke each other; exact token remains native authority',()=>{
 const p=read('src/native/android/TablohIntegrationPlugin.java');
 assert.match(p,/enabled=false; if\(!liveEnabled\)tokens.clear\(\)/);
 assert.match(p,/liveEnabled=false; if\(!enabled\)tokens.clear\(\)/);
 assert.match(p,/token.equals\(c.getSessionToken\(\)\)/);
 assert.match(p,/public void openNavigation/);
});
test('existing cards and fallback paths remain in use without background network or persistence',()=>{
 const s=read('cockpit/smart-media.js'),n=read('cockpit/integration-live.js'),c=read('cockpit/integration-live.css');
 assert.ok(s.includes('live?await live.snapshot():await native().mediaSessions()'));
 assert.ok(s.includes("prefs.mode==='local'&&(!live||player.getAttribute('src'))"));
 assert.ok(s.includes("id:target.id,action:action==='playPause'"));
 assert.ok(n.includes("value?.access===true&&value.navigationStatus==='candidate-notifications'"));
 assert.ok(n.includes('legacy.open=true'));
 assert.ok(n.includes("doc.hidden){navEpoch++;clear();stop()"));
 assert.ok(n.includes('overlay.hidden=true'));
 assert.doesNotMatch(n,/fetch\s*\(|XMLHttpRequest|localStorage|indexedDB|WebSocket|sendBeacon/);
 assert.doesNotMatch(c,/\.auto-stage|\.auto-dock|\.auto-surface|\.auto-vehicle|\.precision-sidebar/);
});
test('Android legacy capture leaves eye, search, settings and fullscreen to their own handlers',async()=>{
 const vm=require('node:vm'),handlers=new Map(),open=[],focus=[];
 const element=()=>({dataset:{},style:{},append(){},querySelector(){return null},setAttribute(){}});
 const preview=element(),card={querySelector:()=>preview};
 const panel={open:false,querySelector:()=>null};
 const input={focus:()=>focus.push('legacy')};
 const doc={body:{dataset:{runtime:'drive'}},documentElement:{lang:'ar'},
  createElement:element,querySelector:sel=>sel==='.auto-nav'?card:null,
  querySelectorAll:()=>[],getElementById:id=>({navigationPanel:panel,navDestination:input}[id]??null),
  addEventListener:(name,fn,capture)=>handlers.set(name,{fn,capture}),
  dispatchEvent:event=>open.push(event.type)};
 const bridge={startLive:async()=>{},snapshot:async()=>({})};
 vm.runInNewContext(read('cockpit/integration-live.js'),{document:doc,queueMicrotask,
  Capacitor:{isNativePlatform:()=>true,isPluginAvailable:()=>true,Plugins:{TablohIntegration:bridge}},
  addEventListener(){},setInterval(){}});
 handlers.get('tabloh-cockpit-ready').fn();
 await new Promise(resolve=>setImmediate(resolve));
 const capture=handlers.get('click');assert.equal(capture.capture,true);
 for(const attr of ['data-nav-live-toggle','data-choose-destination','data-nav-settings','data-nav-expand-map',null]){
  panel.open=false;let prevented=false,stopped=false;
  const btn={matches:selector=>!!attr&&selector.split(',').includes('['+attr+']'),closest:()=>null};
  capture.fn({target:{closest:sel=>sel.includes('.auto-nav')?btn:null},preventDefault(){prevented=true},stopImmediatePropagation(){stopped=true}});
  assert.equal(stopped,!attr,attr||'legacy control still opens');
  assert.equal(prevented,!attr);
  assert.equal(panel.open,!attr);
 }
 assert.deepEqual(open,[]);assert.deepEqual(focus,['legacy']);
});
