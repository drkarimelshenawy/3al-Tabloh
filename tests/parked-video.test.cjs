'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createParkGate,allowedFile,MAX_AGE}=require('../cockpit/parked-video.js');
const zero=(timestamp,extra={})=>({source:'gps',producer:'watch',kmh:0,timestamp,...extra});
function park(g,start=10000,overrides={}){for(let offset=0;offset<=6000;offset+=2000){const time=start+offset;g.accept(zero(time,overrides),time);}}
test('fresh continuous stopped samples are required; elapsed time and duplicates cannot unlock video',()=>{
 const g=createParkGate();assert.equal(g.allowed(10000),false);
 g.accept(zero(10000),10000);g.accept(zero(10000),11000);
 assert.equal(g.allowed(15999),false);
 park(g,20000);assert.equal(g.allowed(25999),false); // last sensor sample cannot come from the future
 park(g,30000);assert.equal(g.allowed(36000),true);
 assert.equal(g.allowed(36000+MAX_AGE),false);
});
test('fresh motion from another sensor closes the gate and restarts the full parked dwell',()=>{
 const g=createParkGate();park(g);
 assert.ok(g.allowed(16000));
 g.accept(zero(16100,{source:'obd',producer:undefined,kmh:1}),16100);
 assert.ok(!g.allowed(16100));
 g.accept(zero(16200),16200);g.accept(zero(18200),18200);g.accept(zero(20200),20200);
 assert.ok(!g.allowed(22000));
 g.accept(zero(22200),22200);assert.ok(g.allowed(22200));
});
test('invalid, unknown, stale and untrusted readings cannot establish parking',()=>{
 for(const attrs of [{kmh:null},{kmh:NaN},{kmh:-1},{source:'preview'},{producer:'simulated'},{kmh:.6}]){
  const g=createParkGate();park(g,10000,attrs);assert.equal(g.allowed(16000),false);
 }
 const g=createParkGate();park(g);assert.ok(g.allowed(16000));
 g.accept(zero(16001,{kmh:null}),16001);assert.ok(!g.allowed(16001));
 g.reset(30000);park(g,20000);assert.ok(!g.allowed(30000));
 park(g,31000);assert.ok(g.allowed(37000));
});
test('only bounded local video content is accepted',()=>{
 for(const f of [undefined,{type:'text/html',size:500},{type:'video/mp4',size:0},{type:'video/mp4',size:Infinity},{type:'video/mp4',size:501*1024*1024},{type:'video/executable',size:1}])assert.ok(!allowedFile(f));
 assert.ok(allowedFile({type:'video/mp4',size:100}));
});
test('actual panel opens and loads only on gestures, then pauses and revokes on motion or hidden',()=>{
 let now=10000,revoked=[],created=0;
 class El{
  constructor(tag){this.tag=tag;this.events={};this.dataset={};this.attrs={};this.children=[];this.hidden=false;this.pauses=0;}
  addEventListener(name,f){(this.events[name]||=[]).push(f);}
  fire(name,event={}){for(const f of this.events[name]||[])f(event);}
  append(...els){this.children.push(...els);}
  setAttribute(k,v){this.attrs[k]=v;}
  hasAttribute(k){return k in this.attrs;}
  removeAttribute(k){delete this.attrs[k];}
  set src(v){this.attrs.src=v;}
  contains(e){return e===this||this.children.some(child=>child.contains(e));}
  focus(){doc.activeElement=this;}
  click(){this.onclick?.();}
  pause(){this.pauses++;}
  load(){}
  querySelector(){return null;}
 }
 const doc=new El('document'),card=new El('article'),root=new El('window');
 doc.body=new El('body');doc.body.dataset.runtime='drive';doc.documentElement={lang:'en'};
 doc.querySelector=()=>card;doc.createElement=tag=>new El(tag);
 let tick;
 const context={document:doc,Date:{now:()=>now},requestAnimationFrame:f=>f(),setInterval:f=>{tick=f;return 1;},clearInterval(){},addEventListener:root.addEventListener.bind(root),
  URL:{createObjectURL:()=>`blob:local-${++created}`,revokeObjectURL:url=>revoked.push(url)}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../cockpit/parked-video.js'),'utf8'),context);
 doc.fire('DOMContentLoaded');
 const [entry,panel]=card.children,[,actions,picker,,video]=panel.children;
 const [pick]=actions.children;
 const speed=(kmh,step=2000)=>{now+=step;root.fire('tabloh-speed-reading',{detail:zero(now,{kmh})});};
 const qualify=()=>{for(let i=0;i<4;i++)speed(0);};
 assert.ok(entry.hidden&&panel.hidden);entry.click();assert.ok(panel.hidden);
 qualify();assert.equal(entry.hidden,false);assert.ok(panel.hidden);assert.equal(created,0);
 entry.click();assert.equal(panel.hidden,false);pick.click();picker.files=[{size:12,type:'video/mp4',name:'Clip'}];picker.fire('change');
 assert.equal(video.hidden,false);assert.equal(created,1);assert.equal(video.autoplay,undefined);
 speed(1);assert.ok(panel.hidden&&entry.hidden&&video.hidden);assert.deepEqual(revoked,['blob:local-1']);assert.ok(video.pauses>0);
 qualify();entry.click();pick.click();picker.fire('change');assert.equal(created,2);
 doc.hidden=true;doc.fire('visibilitychange');assert.ok(panel.hidden&&entry.hidden);assert.deepEqual(revoked,['blob:local-1','blob:local-2']);
 doc.hidden=false;doc.fire('visibilitychange');qualify();assert.equal(entry.hidden,false);assert.ok(panel.hidden);
 entry.click();pick.click();doc.hidden=true;doc.fire('visibilitychange');
 doc.hidden=false;doc.fire('visibilitychange');picker.fire('change');
 assert.equal(created,2);
 qualify();assert.ok(panel.hidden);assert.equal(created,2);
 entry.click();assert.equal(created,3);assert.equal(video.autoplay,undefined);
 now+=MAX_AGE;tick();assert.ok(entry.hidden&&panel.hidden&&video.hidden);
 assert.deepEqual(revoked,['blob:local-1','blob:local-2','blob:local-3']);
});
