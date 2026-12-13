'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createMix,plan,adhanFile}=require('../cockpit/media-streams.js');
test('overlapping alert attenuates adhan without releasing music early or extending its lease',()=>{
 let at=1000;const states=[];
 const mix=createMix(state=>states.push(state),()=>at);
 const endAdhan=mix.begin('adhan',10000);at+=4000;
 const endAlert=mix.begin('alerts',2000);
 assert.equal(mix.begin('alerts',2000),null);
 assert.equal(mix.begin('music',10000),null);
 at+=200;
 endAlert();endAlert();endAdhan();
 assert.deepEqual(states,[
  {music:.3,adhan:1,maxMs:10000},{music:.3,adhan:.25,maxMs:6000},
  {music:.3,adhan:1,maxMs:5800},{music:1,adhan:1,maxMs:0}
 ]);
});
test('zero-volume previews do not duck and file input requires real audio MIME and bounded size',()=>{
 assert.equal(plan({channel:'adhan',playing:true,levels:{music:70,adhan:0}}).ducksMusic,false);
 assert.equal(plan({channel:'alerts',playing:true,levels:{music:70,alerts:100}}).duckedVolume,.21);
 assert.equal(adhanFile({name:'bad.exe',size:100,type:'application/octet-stream'}),null);
 assert.equal(adhanFile({name:'big.mp3',size:101*1024*1024,type:'audio/mpeg'}),null);
 assert.equal(adhanFile({name:'clip.mp3',size:100,type:'audio/mpeg'}).name,'clip.mp3');
});
class Element extends EventTarget {
 constructor(tag){super();this.tagName=tag;this.isConnected=false;this.children=[];this.dataset={};this.paused=true;this.playCalls=0}
 append(...nodes){for(const n of nodes){this.children.push(n);n.isConnected=true}}
 replaceChildren(){this.children=[]}
 setAttribute(){}
 getAttribute(name){return this[name]??null}
 removeAttribute(name){delete this[name]}
 load(){}
 pause(){const changed=!this.paused;this.paused=true;if(changed)this.dispatchEvent(new Event('pause'))}
 play(){this.playCalls++;if(this.rejectPlay)return Promise.reject(Error('blocked'));this.paused=false;this.dispatchEvent(new Event('play'));return Promise.resolve()}
}
function page({includeLocal=false}={}){
 const root=new EventTarget(),doc=new EventTarget(),body=new Element('body'),music=new Element('audio'),streams=new Element('section'),leases=[],revoked=[];
 let levels={music:70,adhan:90,alerts:100};
 const file=new Element('input'),clear=new Element('button'),status=new Element('p'),handlers=new Map(),tones=[],speech=[];
 const session={setActionHandler:(key,fn)=>handlers.set(key,fn)};
 class AudioContext{
  constructor(){this.state='running';this.currentTime=0;this.destination={}}
  createGain(){const gain={};this.gain=gain;return {gain,connect(){}}}
  close(){this.state='closed';return Promise.resolve()}
 }
 // Each fake oscillator captures its own lifecycle without timing races or a speaker.
 AudioContext.prototype.createOscillator=function(){
  const owner=this;
  return {frequency:{},connect(){},start(){owner.frequency=this.frequency.value;tones.push(owner)},stop(){owner.end=this.onended}};
 };
 Object.assign(doc,{documentElement:{lang:'en'},body,createElement:tag=>new Element(tag),getElementById:id=>({
  mediaPlayer:music,'media-streams':streams,mediaAdhan:body.children.find(x=>x.id==='mediaAdhan'),
  ...(includeLocal?{mediaLocalFile:file,mediaStatus:status,mediaClear:clear}:{})
 })[id]});
 Object.assign(root,{document:doc,AudioContext,navigator:{mediaSession:session},speechSynthesis:{speak:message=>speech.push(message),cancel(){}},localStorage:{getItem:()=>JSON.stringify(levels)},CustomEvent,clearTimeout,setTimeout,
  URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:x=>revoked.push(x)}, TablohNativeLocal:{interruptionGain:async(...a)=>leases.push(a)}});
 const context=vm.createContext(root);
 for(const name of ['media-levels','media-streams',...(includeLocal?['local-media','guidance-audio']:[])])vm.runInContext(fs.readFileSync(require.resolve('../cockpit/'+name+'.js'),'utf8'),context);
 doc.dispatchEvent(new Event('DOMContentLoaded'));
 const [picker,play,stop]=streams.children[1].children;
 picker.files=[{name:'adhan.mp3',type:'audio/mpeg',size:403}];
 return {root,doc,music,leases,revoked,play,stop,file,clear,handlers,session,tones,speech,streams,adhan:()=>doc.getElementById('mediaAdhan'),
  changeLevels:next=>{levels={...levels,...next};root.dispatchEvent(new CustomEvent('tabloh-media-levels-change',{detail:{levels}}))}};
}
test('the parked UI ducks both players and Stop restores the latest level, never playback',async()=>{
 const p=page();p.play.dispatchEvent(new Event('click'));await new Promise(setImmediate);
 assert.equal(p.music.volume,.21);assert.equal(p.leases[0][0],.3);
 p.changeLevels({music:50});
 assert.equal(p.music.volume,.15);
 p.stop.dispatchEvent(new Event('click'));
 assert.equal(p.music.volume,.5);assert.equal(p.music.paused,true);
 assert.deepEqual(p.leases.at(-1),[1,0]);assert.deepEqual(p.revoked,['blob:test']);
});
test('denied playback and page hide release the interruption and driving blocks preview',async()=>{
 const p=page();
 p.doc.body.dataset.drivingSafety='active';
 p.play.dispatchEvent(new Event('click'));assert.equal(p.leases.length,0);
 p.doc.body.dataset.drivingSafety='parked';
 p.play.dispatchEvent(new Event('click'));await new Promise(setImmediate);
 p.root.dispatchEvent(new Event('pagehide'));assert.equal(p.music.volume,.7);
 p.adhan().rejectPlay=true;
 p.play.dispatchEvent(new Event('click'));await new Promise(setImmediate);
 assert.deepEqual(p.leases.at(-1),[1,0]);assert.equal(p.music.volume,.7);
 assert.equal(p.revoked.length,2);
});

test('real web transport Pause and Stop never replay music when guidance, prayer and a confirmed alert overlap',async()=>{
 const p=page({includeLocal:true});
 p.file.files=[{name:'local.wav',type:'audio/wav',size:1024}];
 p.file.dispatchEvent(new Event('change'));p.handlers.get('play')();
 assert.equal(p.session.playbackState,'playing');
 const toggle=p.streams.children.flatMap(node=>node.children).find(node=>node.id==='media-vehicle-warning');
 toggle.checked=true;toggle.dispatchEvent(new Event('change'));
 const guide=p.root.TablohGuidanceAudio.create({synthesis:p.root.speechSynthesis,begin:p.root.TablohMediaStreams.beginGuidance});
 assert.equal((await p.root.TablohMediaStreams.prayerReminder()).played,true);
 assert.equal(p.tones[0].gain.value,.315);
 guide.speak({text:'Turn left',volume:1});p.speech[0].onstart();
 assert.equal(p.tones[0].gain.value,.07875);
 p.root.TablohMediaStreams.vehicleWarning({type:'mil',source:'vehicle',severity:'warning'});
 assert.deepEqual(p.tones.map(tone=>tone.frequency),[520,880],'confirmed warning is not dropped behind prayer');
 assert.equal(p.tones[1].gain.value,.35);
 p.handlers.get('pause')();assert.equal(p.session.playbackState,'paused');
 p.changeLevels({music:50});
 p.speech[0].onend();
 assert.equal(p.tones[0].gain.value,.07875,'prayer remains attenuated while alert still sounds');
 p.tones[0].end();assert.equal(p.music.volume,.15,'alert alone still ducks');
 p.tones[1].end();assert.equal(p.music.volume,.5);
 assert.equal(p.session.playbackState,'paused');assert.equal(p.music.playCalls,1);
 p.handlers.get('play')();
 assert.equal(p.music.playCalls,2,'only the second explicit action starts again');
 await p.root.TablohMediaStreams.prayerReminder();
 guide.speak({text:'Turn right',volume:1});p.speech[1].onstart();
 p.root.TablohMediaStreams.vehicleWarning({type:'mil',source:'vehicle',severity:'warning'});
 p.clear.dispatchEvent(new Event('click'));
 p.tones[3].end();p.tones[2].end();p.speech[1].onend();
 assert.equal(p.session.playbackState,'none');
 assert.equal(p.music.getAttribute('src'),null);
 assert.equal(p.music.paused,true);assert.equal(p.music.playCalls,2);
 assert.equal(p.music.volume,.5);
});

test('selected file is opt-in for scheduled prayer and releases gain on cancellation',async()=>{
 const p=page();
 const picker=p.streams.children[1].children[0];
 const toggle=p.streams.children.flatMap(node=>node.children).find(node=>node.id==='media-adhan-reminder-file');
 assert.ok(toggle);
 toggle.checked=true;toggle.dispatchEvent(new Event('change'));
 assert.equal((await p.root.TablohMediaStreams.prayerReminder()).played,true);
 assert.equal(p.adhan().playCalls,1);assert.equal(p.tones.length,0);
 p.root.TablohMediaStreams.cancelPrayerReminder();
 assert.equal(p.adhan().paused,true);assert.equal(p.music.volume,.7);
 assert.equal(p.music.playCalls,0);
 picker.dispatchEvent(new Event('change'));
 assert.equal(toggle.checked,false);
 assert.equal((await p.root.TablohMediaStreams.prayerReminder()).played,true);
 assert.equal(p.tones[0].frequency,520);
 p.root.TablohMediaStreams.cancelPrayerReminder();
});

test('maintenance sound is eligible only for explicitly due records for the active vehicle',()=>{
 const {manualMaintenanceDue}=require('../cockpit/media-streams.js');
 const vehicle={id:'v1',currentOdometer:10000},today='2026-12-13',now=Date.UTC(2026,11,13);
 const row={id:'one',vehicleId:'v1',status:'planned',nextDueOdometer:10000};
 const records=[row,{...row,id:'two',nextDueOdometer:null,nextDueDate:'2026-12-13'},
  {...row,id:'other',vehicleId:'v2'},{...row,id:'estimated',estimated:true},
  {...row,id:'uncalibrated',smartKey:'engineOil'},{...row,id:'done',status:'fulfilled'},
  {...row,id:'future',nextDueOdometer:10001,nextDueDate:'2026-12-14'},{...row,id:'snoozed'}];
 assert.deepEqual(manualMaintenanceDue(vehicle,records,{'maint:snoozed':{until:now+1000}},today,now).map(x=>x.id),['one','two']);
 assert.deepEqual(manualMaintenanceDue({id:'v1',currentOdometer:''},[row],{},today,now),[]);
 for(const invalid of [true,0,[],{},'1e4',' 10000 '])assert.deepEqual(manualMaintenanceDue({id:'v1',currentOdometer:invalid},[row],{},today,now),[]);
 assert.deepEqual(manualMaintenanceDue(vehicle,[{...row,nextDueOdometer:0}],{},today,now),[]);
 assert.deepEqual(manualMaintenanceDue(vehicle,[{...row,nextDueOdometer:null,nextDueDate:'2026-02-31'}],{},today,now),[]);
});
