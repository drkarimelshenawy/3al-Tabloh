'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=relative=>fs.readFileSync(path.join(__dirname,'..',relative),'utf8');
const smart=require('../cockpit/smart-media.js');

test('Smart Auto picks an active external session and respects fixed/local sources',()=>{
 const sessions=[
  {packageName:'com.altabloh.app.qa',playing:true,title:'Local audio'},
  {packageName:'com.hihonor.music',playing:false,title:'HONOR Music'},
  {packageName:'com.spotify.music',playing:true,title:'Spotify'}
 ];
 assert.equal(smart.selectSession(sessions,'auto','com.hihonor.music').packageName,'com.spotify.music');
 assert.equal(smart.selectSession(sessions,'fixed','com.hihonor.music').packageName,'com.hihonor.music');
 assert.equal(smart.selectSession(sessions,'local','com.hihonor.music'),null);
 assert.equal(smart.selectSession([], 'auto','com.hihonor.music'),null);
});

test('Invalid media preferences degrade without losing the local player',()=>{
 assert.deepEqual(smart.safePrefs({getItem:()=>'{bad'}),{});
 assert.deepEqual(smart.safePrefs({getItem:()=>JSON.stringify({mode:'local',defaultApp:'com.hihonor.music'})}),
  {mode:'local',defaultApp:'com.hihonor.music'});
});

test('Music picker never uses the general installed-app list',()=>{
 const js=read('cockpit/smart-media.js');
 assert.match(js,/native\(\)\.listMediaApps\(\)/);
 assert.doesNotMatch(js,/native\(\)\.listApps\(\)/);
 assert.match(js,/launch only|فتح التطبيق فقط/);
 assert.match(js,/seen\.has\(app\.packageName\)/);
});

test('Metadata-only Android player allows a deliberate resume while parked',()=>{
 const session={packageName:'com.hihonor.music',playing:false,canPlay:false,title:'HONOR Music'};
 const request={source:'remote',session,canResume:true,driving:false};
 assert.deepEqual(smart.primaryAction(request),{kind:'resume',packageName:session.packageName});
 assert.deepEqual(smart.primaryAction({...request,driving:true}),{kind:'disabled'});
 assert.deepEqual(smart.primaryAction({...request,blocked:true}),{kind:'disabled'});
 assert.deepEqual(smart.primaryAction({...request,session:{...session,playing:true}}),{kind:'disabled'});
 assert.deepEqual(smart.primaryAction({...request,driving:true,session:{...session,canPlay:true}}),{kind:'control'});
});

test('An empty fixed source never resumes an unrelated last player',()=>{
 const fixed={source:'fallback',prefs:{mode:'fixed'},lastPackage:'com.spotify.music',canResume:true};
 assert.deepEqual(smart.primaryAction(fixed),{kind:'picker'});
 assert.deepEqual(smart.primaryAction({...fixed,prefs:{mode:'fixed',defaultApp:'com.hihonor.music'}}),
  {kind:'resume',packageName:'com.hihonor.music'});
 assert.deepEqual(smart.primaryAction({...fixed,driving:true}),{kind:'disabled'});
});

test('Explicit local-only policy beats a live external session',()=>{
 const session={id:'spotify',packageName:'com.spotify.music',playing:true};
 assert.equal(smart.selectLiveSession([session],{mode:'local',localOnly:true},null),null);
 assert.deepEqual(smart.primaryAction({source:'local',canResume:true,session}),{kind:'local'});
});

test('Android discovers music candidates, not arbitrary audio viewers',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 const section=java.slice(java.indexOf('public void listMediaApps('),java.indexOf('public void resumeMedia('));
 assert.match(section,/queryIntentServices/);
 assert.match(section,/CATEGORY_APP_MUSIC/);
 assert.match(section,/MEDIA_SEARCH_ACTION/);
 assert.match(section,/KNOWN_MUSIC_PACKAGES/);
 assert.match(section,/recognizableMusicName/);
 assert.doesNotMatch(section,/ACTION_VIEW|audio\/\*/);
 assert.doesNotMatch(section,/QUERY_ALL_PACKAGES/);
 assert.match(section,/rows|candidates/);
});

test('Android resume uses active session, MediaBrowser and explicit open fallback',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 assert.match(java,/public void resumeMedia\(PluginCall call\)/);
 assert.match(java,/requestControllerPlay\(controller\)/);
 assert.match(java,/new android\.media\.browse\.MediaBrowser/);
 assert.match(java,/getSessionToken\(\)/);
 assert.match(java,/openSelectedMediaApp\(pkg, call\)/);
 assert.match(java,/"status", "opened"/);
 assert.match(java,/"status", "play-requested"/);
});

test('Media-button-only apps receive compatible play/pause events',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 assert.match(java,/KEYCODE_MEDIA_PLAY_PAUSE/);
 assert.match(java,/requestControllerPause\(selected\)/);
 assert.match(java,/requestControllerPlay\(selected\)/);
 assert.match(java,/ACTION_SKIP_TO_NEXT/);
 assert.match(java,/ACTION_SKIP_TO_PREVIOUS/);
});

test('Scoped Android visibility and explicit listener access remain required',()=>{
 const config=read('scripts/configure-drive-launcher.cjs');
 assert.match(config,/android\.intent\.category\.APP_MUSIC/);
 assert.match(config,/android\.media\.browse\.MediaBrowserService/);
 assert.match(config,/android\.intent\.action\.MEDIA_SEARCH/);
 assert.match(config,/BIND_NOTIFICATION_LISTENER_SERVICE/);
 assert.doesNotMatch(config,/<uses-permission[^>]*QUERY_ALL_PACKAGES/);
 const listener=read('src/native/android/TablohMediaListenerService.java');
 assert.doesNotMatch(listener,/onNotificationPosted|onNotificationRemoved/);
});

test('Play UI is untouched in local mode and both cockpits share the same controller',()=>{
 const js=read('cockpit/smart-media.js'),html=read('cockpit/index.html');
 assert.match(js,/source==='local'|source='local'/);
 assert.match(js,/player\.getAttribute\('src'\)/);
 assert.match(js,/prefs=\{\.\.\.prefs,mode:'local'\}/);
 assert.match(html,/smart-media\.js/);
 assert.match(read('cockpit/sovereign-ui.js'),/mode==='autohome'/);
});

test('Offline bundle knows its newly changed Smart Media source',()=>{
 const pkg=JSON.parse(read('package.json')),sw=read('sw.js');
 assert.match(sw,/cockpit\/smart-media\.js/);
 assert.ok(sw.includes('3al-tabloh-v'+pkg.version+'-r'+pkg.cacheRevision));
});

test('local focus survives pause until switching explicitly to a native source',()=>{
 assert.ok(smart.useLocal({mode:'auto'},true,true,true));
 assert.ok(smart.useLocal({mode:'auto'},true,false,false));
 assert.ok(!smart.useLocal({mode:'auto'},true,false,true));
 assert.ok(!smart.useLocal({mode:'fixed'},true,true,false));
 assert.ok(smart.useLocal({mode:'local',localOnly:true},false,false,true));
});

test('seek accepts only bounded meaningful targets and Previous may restart the current song',()=>{
 for(const input of ['',NaN,-1,101,Infinity])assert.equal(smart.seekTarget(input,100000),null);
 assert.equal(smart.seekTarget(0,100000),0);
 assert.equal(smart.seekTarget('75',100000),75000);
 const song={id:'player',mediaId:'track-1',title:'Track',position:8000};
 assert.ok(smart.commandConfirmed(song,{...song,position:1300},'previous'));
 assert.ok(!smart.commandConfirmed(song,{...song,position:7600},'previous'));
 assert.ok(!smart.commandConfirmed(song,{...song,mediaId:'another-track',position:1000},'seek',1000));
});
test('live cockpit Play click reaches native HONOR resume, once and only when parked',async()=>{
 const vm=require('node:vm');
 class Element {
  constructor(){this.events={};this.dataset={};this.attrs={};this.children=[];this.disabled=false;this.style={setProperty(){}};}
  addEventListener(name,handler){(this.events[name]||=[]).push(handler)}
  fire(name,event={}){for(const handler of this.events[name]||[])handler(event)}
  setAttribute(name,value){this.attrs[name]=value}
  getAttribute(name){return this.attrs[name]??null}
  removeAttribute(name){delete this.attrs[name]}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  querySelector(key){return this.selectors?.[key]??null}
  getBoundingClientRect(){return {top:80,right:990,bottom:180}}
  showModal(){this.open=true}
 }
 const doc=new Element(),player=new Element(),main=new Element(),card=new Element(),button=new Element();
 const title=new Element(),detail=new Element(),seek=new Element(),pick=new Element();
 doc.selectors={'.auto-media':card,'.automotive':main};
 const ids={mediaPlayer:player,autoTrack:title,autoPlayback:detail};
 doc.getElementById=id=>ids[id];doc.documentElement={lang:'en'};doc.body=new Element();
 doc.createElement=()=>new Element();
 card.selectors={'[data-auto-action="play"]':button,'.precision-media-source':pick,'.precision-seek':seek};
 const calls=[],controls=[],listeners=new Element();
 const session={id:'honor',packageName:'com.hihonor.music',title:'Song',label:'HONOR Music',playing:false,canPlay:false};
 let done;
 const bridge={mediaSessions(){throw Error('legacy snapshot used in live mode')},controlMedia(){throw Error('wrong bridge')},
  resumeMedia(args){calls.push(args.packageName);return new Promise(resolve=>{done=resolve})}};
 const ctx={document:doc,innerWidth:1024,innerHeight:350,requestAnimationFrame:cb=>cb(),setInterval:()=>1,clearInterval:()=>{},queueMicrotask,
  addEventListener:listeners.addEventListener.bind(listeners),removeEventListener(){},
  Capacitor:{isNativePlatform:()=>true},TablohDriveNative:{plugin:()=>bridge},
  TablohIntegrationLive:{available:()=>true,snapshot:async()=>({access:true,sessions:[{...session}]}),control:async command=>{
   controls.push({id:command.id,action:command.action,position:command.position});
   if(command.action==='seek')session.position=command.position;
  }},
  localStorage:{getItem:()=>JSON.stringify({mode:'auto'}),setItem(){}}
 };
 vm.runInNewContext(read('cockpit/smart-media.js'),ctx);
 doc.fire('DOMContentLoaded');await new Promise(setImmediate);
 const click=()=>main.fire('click',{target:{closest:sel=>sel.includes('play')?button:null},
  preventDefault(){},stopImmediatePropagation(){}});
 assert.equal(title.textContent,'Song');
 assert.equal(button.disabled,false);
 doc.body.dataset.drivingSafety='active';listeners.fire('tabloh-speed');
 assert.equal(button.disabled,true);click();assert.deepEqual(calls,[]);
 doc.body.dataset.drivingSafety='parked';listeners.fire('tabloh-speed');
 click();click();assert.deepEqual(calls,['com.hihonor.music']);
 assert.equal(button.disabled,true);assert.equal(button.getAttribute('aria-pressed'),'false');
 done({status:'opened'});await new Promise(setImmediate);
 assert.match(detail.children[0].children[0].textContent,/Start a track there/);
 assert.equal(button.getAttribute('aria-pressed'),'false');
 assert.equal(button.disabled,false);
 session.playing=true;session.canPause=true;
 listeners.fire('tabloh-media-changed');await new Promise(setImmediate);
 assert.equal(button.getAttribute('aria-pressed'),'true');
 assert.doesNotMatch(detail.children[0].children[0].textContent,/Start a track there/);
 session.position=20000;session.duration=100000;session.canSeek=true;
 listeners.fire('tabloh-media-changed');await new Promise(setImmediate);
 assert.equal(seek.value,'20');doc.activeElement=seek;
 seek.value='75';seek.fire('input');
 session.position=21000;listeners.fire('tabloh-media-changed');await new Promise(setImmediate);
 assert.equal(seek.value,'75');
 seek.fire('change');await new Promise(setImmediate);
 assert.deepEqual(controls,[{id:'honor',action:'seek',position:75000}]);
 session.position=80000;listeners.fire('tabloh-media-changed');await new Promise(setImmediate);
 assert.equal(seek.value,'80'); // focus remains but playback advances
 player.paused=false;player.setAttribute('src','blob:local-audio');player.fire('play');await new Promise(setImmediate);
 assert.equal(seek.dataset.external,'false');
 player.paused=true;player.fire('pause');await new Promise(setImmediate);
 assert.equal(seek.dataset.external,'false');
 assert.match(detail.textContent,/Paused/);assert.equal(button.getAttribute('aria-pressed'),'false');
 player.paused=false;player.fire('play');await new Promise(setImmediate);
 pick.fire('click',{preventDefault(){},stopImmediatePropagation(){}});
 const dialog=doc.body.children.at(-1);dialog.close=()=>{dialog.open=false};
 dialog.children.find(x=>x.className==='smart-media-advanced').children.find(x=>x.className==='precision-pref-save').onclick();await new Promise(setImmediate);
 assert.equal(player.paused,false);assert.equal(seek.dataset.external,'false');
});
