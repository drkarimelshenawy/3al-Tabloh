'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const adhan=require('../assets/adhan-4.4.6.umd.min.js');
const {createReminderTracker,createReminderClaims}=require('../assets/autohome-prayer-card.js');
const dawn=Date.parse('2026-01-15T03:21:00Z');
const rows=[{id:'fajr',time:new Date(dawn)}];
function tick(tracker,now,extra={}){return tracker.tick({place:'cairo',rows,now,eligible:true,...extra})}
test('only a timely forward crossing in a continuously eligible place cues a prayer',()=>{
 const tracker=createReminderTracker();
 assert.equal(tick(tracker,dawn-59950),null);
 assert.equal(tick(tracker,dawn+50),'fajr');
 assert.equal(tick(tracker,dawn+110),null);
 tracker.reset();
 assert.equal(tick(tracker,dawn+50),null,'initial mount just arms');
 assert.equal(tick(tracker,dawn-500),null,'clock went backwards');
 assert.equal(tick(tracker,dawn+15100),null,'no backlog replay after late tick');
 tracker.reset();tick(tracker,dawn-30000);
 assert.equal(tick(tracker,dawn+50,{place:'aswan'}),null,'a location change just arms');
 tracker.reset();tick(tracker,dawn-30000);tick(tracker,dawn+50,{eligible:false});
 assert.equal(tick(tracker,dawn+150),null,'hidden or driving interval does not replay');
});
test('duplicate mounted prayer surfaces share the same Cairo prayer claim',()=>{
 const claim=createReminderClaims(),a=createReminderTracker(claim),b=createReminderTracker(claim);
 tick(a,dawn-100);tick(b,dawn-100);
 assert.equal(tick(a,dawn+50),'fajr');
 assert.equal(tick(b,dawn+50),null);
});
class Element extends EventTarget{
 constructor(tag){super();this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.visible=true;this.isConnected=false;this.classList={add(){}}}
 get childElementCount(){return this.children.length}
 append(...add){for(const x of add){x.isConnected=this.isConnected;this.children.push(x)}}
 prepend(...nodes){for(const n of nodes)n.isConnected=this.isConnected;this.children.unshift(...nodes)}
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 remove(){}
 setAttribute(k,v){this.attrs[k]=v}
 getAttribute(k){return this.attrs[k]}
 getClientRects(){return this.visible?[{}]:[]}
 showModal(){this.open=true}
 close(){this.open=false;this.dispatchEvent(new Event('close'))}
}
function page({level=90,holdTone=false,suspended=false}={}){
 const root=new EventTarget(),document=new EventTarget(),body=new Element('body'),card=new Element('article'),card2=new Element('article'),tone=[],mix=[],gains=[],contexts=[];
 const levels={adhan:level,alerts:100,music:70};let finish,resume;
 card.isConnected=card2.isConnected=body.isConnected=true;
 let clock=dawn-59950,seq=0;const pending=new Map(),store=new Map([['3al-tabloh:autohome:prayer-place:v1','{"kind":"city","id":"cairo"}']]);
 class FakeDate extends Date{static now(){return clock}}
 class AudioContext{
  constructor(){this.state=suspended?'suspended':'running';this.currentTime=0;this.destination={};contexts.push(this)}
  resume(){return new Promise(resolve=>{resume=()=>{if(this.state!=='closed')this.state='running';resolve()}})}
  createOscillator(){return {frequency:{},connect(){},start(){tone.push(this.frequency.value)},stop(){finish=this.onended;if(!holdTone)finish()}}}
  createGain(){const gain={};gains.push(gain);return {gain,connect(){}}}
  close(){this.state='closed';return Promise.resolve()}
 }
 Object.assign(document,{body,hidden:false,documentElement:{lang:'en'},createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),
  getElementById:()=>null,querySelector:()=>null});
 Object.assign(root,{document,adhan,Date:FakeDate,AudioContext,CustomEvent,
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  setTimeout:(fn,wait)=>{pending.set(++seq,{fn,due:clock+wait});return seq},clearTimeout:id=>pending.delete(id),
  TablohMediaLevels:{read:()=>levels,setMusicFactor:x=>mix.push(x)}});
 const ctx=vm.createContext(root);
 for(const path of ['../cockpit/media-streams.js','../assets/autohome-prayer-card.js'])
  vm.runInContext(fs.readFileSync(require.resolve(path),'utf8'),ctx);
 root.TablohAutoHomeCards.prayer(card);root.TablohAutoHomeCards.prayer(card2);
 function optIn(){
  card.children[0].children[0].children[1].onclick();
  const checkbox=body.children[0].children.find(x=>x.children.some(e=>e.type==='checkbox')).children[0];
  checkbox.checked=true;checkbox.onchange();
 }
 function wake(now){
  clock=now;
  for(const [id,timer] of [...pending]){
   if(timer.due<=now&&pending.delete(id))timer.fn();
  }
 }
 return {tone,mix,gains,contexts,document,root,card,card2,optIn,wake,pending,setTime:now=>clock=now,
  finish:()=>finish?.(),resume:()=>resume?.(),setLevel:(value,{emit=true}={})=>{levels.adhan=value;if(emit)root.dispatchEvent(new CustomEvent('tabloh-media-levels-change'));}};
}
test('actual opt-in card reuses its timer and existing media gain, one chime across two surfaces',()=>{
 const p=page();p.optIn();
 assert.equal(p.pending.size,2,'only the existing one draw timer per card');
 p.wake(dawn+50);
 assert.deepEqual(p.tone,[520]);
 assert.deepEqual(p.mix,[.3,1]);
});
test('default off, zero adhan level, moving and resuming hidden never chime',()=>{
 const off=page();off.wake(dawn+50);assert.deepEqual(off.tone,[]);
 const mute=page({level:0});mute.optIn();mute.wake(dawn+50);assert.deepEqual(mute.tone,[]);
 const driving=page();driving.optIn();driving.setTime(dawn-1000);
 driving.root.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:25}}));driving.wake(dawn+50);
 assert.deepEqual(driving.tone,[]);
 const hidden=page();hidden.optIn();hidden.document.hidden=true;hidden.document.dispatchEvent(new Event('visibilitychange'));
 assert.equal(hidden.pending.size,0);
 hidden.setTime(dawn+50);hidden.document.hidden=false;hidden.document.dispatchEvent(new Event('visibilitychange'));
 assert.deepEqual(hidden.tone,[]);
});

test('a live prayer chime follows both the current user level and concurrent guidance ducking',async()=>{
 const p=page({level:100,holdTone:true});
 const cue=await p.root.TablohMediaStreams.prayerReminder();
 assert.equal(cue.volume,1);assert.deepEqual(p.tone,[520]);
 assert.equal(p.gains[0].value,.35);
 p.setLevel(60);
 assert.equal(p.gains[0].value,.21);
 const done=p.root.TablohMediaStreams.beginGuidance(1000);
 assert.equal(p.gains[0].value,.0525);
 p.setLevel(40);
 assert.equal(p.gains[0].value,.035);
 done();
 assert.equal(p.gains[0].value,.14);
 p.setLevel(0);
 assert.equal(p.contexts[0].state,'closed');
 assert.equal(p.mix.at(-1),1);
 p.finish(); // already canceled: stale onended must not re-duck or re-open audio
 assert.equal(p.mix.at(-1),1);
});
test('a suspended engine uses the latest preference without announcing old volume or leaking a muted tone',async()=>{
 const p=page({level:80,suspended:true});
 const ready=p.root.TablohMediaStreams.prayerReminder();
 p.setLevel(30,{emit:false});p.resume();
 assert.equal((await ready).volume,.3);assert.equal(p.gains[0].value,.105);
 const muted=page({level:80,suspended:true});
 const pending=muted.root.TablohMediaStreams.prayerReminder();
 muted.setLevel(0,{emit:false});muted.resume();
 const result=await pending;
 assert.equal(result.played,false);assert.match(result.reason,/prayer audio level/);
 assert.deepEqual(muted.tone,[]);assert.equal(muted.contexts[0].state,'closed');
});
