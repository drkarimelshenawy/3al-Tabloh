'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {commandConfirmed,selectLiveSession}=require('../cockpit/smart-media.js');
const {zoomBand}=require('../cockpit/cockpit-v4.js');
const {turnCue}=require('../cockpit/integration-live.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const a={id:'a',packageName:'com.spotify.music',title:'A',artist:'Artist',mediaId:'1',playing:true,paused:false,position:12000,startedAt:100};
test('a newly started provider takes precedence, a fixed provider remains fixed',()=>{
 const b={...a,id:'b',packageName:'com.hihonor.music',startedAt:200};
 assert.equal(selectLiveSession([a,b],{mode:'auto'},'a'),b);
 assert.equal(selectLiveSession([a,{...b,startedAt:0}],{mode:'auto'},'a'),a);
 assert.equal(selectLiveSession([a,b],{mode:'fixed',defaultApp:a.packageName},'a'),a);
});
test('transport verification checks exact session and real state, not dispatch success',()=>{
 assert.equal(commandConfirmed(a,{...a,playing:false,paused:true},'playPause'),true);
 assert.equal(commandConfirmed({...a,playing:false,paused:true},a,'playPause'),true);
 assert.equal(commandConfirmed(a,{...a,playing:false,paused:false},'playPause'),false);
 assert.equal(commandConfirmed(a,{...a,id:'b',playing:false,paused:true},'playPause'),false);
 assert.equal(commandConfirmed(a,a,'next'),false);
 assert.equal(commandConfirmed(a,{...a,mediaId:'2'},'next'),true);
 assert.equal(commandConfirmed(a,{...a,title:'B'},'previous'),true);
 assert.equal(commandConfirmed(a,{...a,position:30200},'seek',30000),true);
 assert.equal(commandConfirmed(a,{...a,position:20000},'seek',30000),false);
 assert.equal(commandConfirmed(a,null,'next'),false);
});
test('zoom follows speed bands with hysteresis and rejects unreliable speeds',()=>{
 assert.equal(zoomBand(0,16),16);assert.equal(zoomBand(44,16),16);assert.equal(zoomBand(45,16),15);
 assert.equal(zoomBand(40,15),15);assert.equal(zoomBand(32,15),16);
 assert.equal(zoomBand(85,15),14);assert.equal(zoomBand(75,14),14);assert.equal(zoomBand(70,14),15);
 assert.equal(zoomBand(null,15),15);assert.equal(zoomBand(-1,14),14);assert.equal(zoomBand(400,15),15);
});
test('direction icons only reflect explicit instructions, never cardinal directions or ETA guesses',()=>{
 assert.equal(turnCue('Turn right onto Main Road'),'↱');
 assert.equal(turnCue('انعطف يسارًا'),'↰');
 assert.equal(turnCue('Continue straight'),'↑');
 for(const s of ['Head east','Arrive 6:38 AM','Keep left','Turn rightish',null])assert.equal(turnCue(s),'');
});
test('native observes and releases session callbacks; no background commands',()=>{
 const j=read('src/native/android/TablohIntegrationPlugin.java');
 assert.match(j,/addOnActiveSessionsChangedListener/);assert.match(j,/removeOnActiveSessionsChangedListener/);
 assert.match(j,/registerCallback\(callback,main\)/);assert.match(j,/unregisterCallback/);
 assert.match(j,/handleOnPause\(\)\{foreground=false;stopObservers/);
 assert.match(j,/onMetadataChanged\(MediaMetadata metadata\)/);
 assert.match(j,/onSessionDestroyed\(\)/);
 assert.match(j,/if \(foreground && liveEnabled\) notifyListeners\("mediaChanged"/);
});
test('old local listener cannot overwrite remote media and retry never repeats transport commands',()=>{
 const s=read('cockpit/smart-media.js'),v=read('cockpit/sovereign-ui.js'),l=read('cockpit/integration-live.js');
 assert.ok(v.includes("?.dataset.external==='true')return;"));
 assert.ok(s.includes("root.addEventListener('tabloh-media-changed',onMediaChanged)"));
 const part=s.slice(s.indexOf('async function send('),s.indexOf('async function resumePackage('));
 assert.equal((part.match(/await live\.control\(/g)||[]).length,1);
 assert.ok(part.includes('await live.snapshot(true)'));
 assert.ok(s.includes('Date.now()-lastGoodAt<6000'));
 assert.ok(l.includes("p.addListener('mediaChanged'"));assert.ok(l.includes('rev===revision'));
});
test('night map is limited to tile pane and map gestures remain independent',()=>{
 const c=read('cockpit/cockpit-v4.css'),s=read('cockpit/cockpit-v4.js');
 assert.match(c,/\.cockpit-v4-dark \.leaflet-tile-pane\{filter:/);
 assert.match(c,/data-live-map=true\]::after\{display:none\}/);
 // Phase 03 split the stacked controls; retain the shipped top-left zoom position.
 assert.ok(s.includes("map.zoomControl.setPosition('topleft')"));
 assert.ok(s.includes("if(!adjusting)manualZoom=true"));
 assert.ok(s.includes('now-lastZoom>=15000'));
 assert.doesNotMatch(c,/\.auto-stage|\.auto-dock|\.auto-surface|\.precision-sidebar/);
});
