const assert=require('node:assert/strict');
const test=require('node:test');
const {normalize,effective}=require('../cockpit/cockpit-theme-picker.js');
const {ids,state,cursorPosition}=require('../cockpit/approved-speedometers.js');
const {metrics,speedReading,obdReading}=require('../cockpit/sensor-summary.js');

test('four Pro choices extend the saved Drive Mode selector without reassigning AutoHome or existing defaults',()=>{
 for(const id of ['pro-classic','pro-digital','pro-sport','pro-minimal','track-sport','pit-lane','apex-gt','light-arc','road-sport','blue-hud']){
  assert.ok(ids.includes(id));
  assert.equal(effective('drive',normalize('drive',{gauge:id})),id);
  assert.equal(effective('autohome',normalize('autohome',{gauge:id})),null);
 }
 assert.equal(effective('drive',normalize('drive',null)),'classic');
 assert.equal(effective('drive',normalize('drive',{theme:'day-sport'})),'digital');
});

test('calibrated faces keep 75% through 120 and the marker pegs at 200 without clipping the digital readout',()=>{
 assert.deepEqual(state(120),{value:120,scaleValue:120,fraction:.75});
 assert.deepEqual(state(205),{value:205,scaleValue:200,fraction:1});
 assert.deepEqual(state(null),{value:null,scaleValue:null,fraction:null});
 assert.equal(cursorPosition('pro-sport',205),cursorPosition('pro-sport',200));
 assert.equal(cursorPosition('pro-classic',205),cursorPosition('pro-classic',200));
 assert.equal(cursorPosition('pro-minimal',80),null);
 assert.equal(cursorPosition('pro-digital',80),null);
});

test('only actual speed events, including a verified zero, appear',()=>{
 assert.deepEqual(speedReading({source:'gps',kmh:0}),{source:'GPS',value:0});
 assert.deepEqual(speedReading({source:'obd',kmh:204.9}),{source:'OBD',value:205});
 for(const event of [null,{source:'preview',kmh:80},{source:'gps',kmh:'4'},{source:'gps',kmh:-1}]){
  assert.equal(speedReading(event),null);
 }
});

test('OBD keeps disconnected, unsupported and missing/stale distinct, never substituting zero',()=>{
 const rpm=metrics.find(metric=>metric[0]==='0C'),now=12000;
 const reading={pid:'0C',timestamp:now,reading:{value:0,unit:'rpm'}};
 const sample=({connected=true,rows=[reading]}={})=>({connected,rows});
 assert.deepEqual(obdReading(rpm,sample(),null,now),{value:0,status:'live'});
 assert.deepEqual(obdReading(rpm,sample({connected:false}),null,now),{value:null,status:'disconnected'});
 assert.deepEqual(obdReading(rpm,sample({rows:[]}),{connected:true,pidDiscoveryComplete:true,supportedPids:['05']},now),{value:null,status:'unsupported'});
 assert.deepEqual(obdReading(rpm,sample({rows:[]}),{connected:true,pidDiscoveryComplete:false,supportedPids:['05']},now),{value:null,status:'unavailable'});
 assert.deepEqual(obdReading(rpm,sample(),null,now+5001),{value:null,status:'unavailable'});
 assert.deepEqual(obdReading(rpm,sample(),null,now-1),{value:null,status:'unavailable'});
 assert.deepEqual(obdReading(rpm,sample({rows:[{...reading,reading:{value:100,unit:'V'}}]}),null,now),{value:null,status:'unavailable'});
});

const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
class Element{
 constructor(){this.children=[];this.dataset={};this.attributes={};this.style={setProperty(){}}}
 append(...children){for(const child of children){child.parent=this;this.children.push(child)}}
 prepend(child){child.parent=this;this.children.unshift(child)}
 remove(){this.parent.children=this.parent.children.filter(child=>child!==this)}
 setAttribute(name,value){this.attributes[name]=value}
 toggleAttribute(name,on){if(on)this.attributes[name]='';else delete this.attributes[name]}
}

test('cockpit-ready mounts the sensors after the settings deck, with selected live gauge using shared event',async()=>{
 const doc=new EventTarget(),window=new EventTarget(),dial=new Element(),target=new Element(),stage=new Element();
 const event=(name,detail)=>{const e=new Event(name);e.detail=detail;return e};
 let deckMounted=false;
 Object.assign(doc,{
  body:{dataset:{runtime:'drive',cockpitGauge:'pro-sport'}},documentElement:{lang:'en'},readyState:'loading',hidden:false,
  querySelector(selector){return selector==='.auto-cluster .dial'?dial:selector==='.auto-stage'?stage:deckMounted?target:null},
  createElement:()=>new Element(),createElementNS:()=>new Element()
 });
 const ctx=Object.assign(window,{document:doc,queueMicrotask,setTimeout,clearTimeout});
 for(const name of ['sensor-summary','approved-speedometers']){
  runInNewContext(readFileSync(require.resolve('../cockpit/'+name+'.js'),'utf8'),ctx);
 }
 doc.addEventListener('tabloh-cockpit-ready',()=>{deckMounted=true});
 doc.dispatchEvent(event('tabloh-cockpit-ready'));
 await new Promise(resolve=>queueMicrotask(resolve));
 const panel=target.children[0],fields=panel.children[2].children.map(field=>field.children[1]);
 assert.equal(panel.children[0].textContent,'Vehicle readings');
 assert.equal(panel.children[1].textContent,'Adapter disconnected');
 assert.equal(dial.dataset.approvedSpeedometer,'pro-sport');
 assert.equal(dial.children[0].dataset.available,'false');
 window.dispatchEvent(event('tabloh-speed',{source:'gps',kmh:205}));
 window.dispatchEvent(event('tabloh-obd-readings',{connected:true,rows:[{pid:'0C',reading:{value:0,unit:'rpm'},timestamp:Date.now()}]}));
 assert.equal(dial.children[0].dataset.available,'true');
 assert.equal(dial.children[0].dataset.overScale,'true');
 assert.equal(fields[0].textContent,'205 km/h · GPS');
 assert.equal(fields[1].textContent,'0 rpm');
 assert.equal(stage.children[0].children[2].children[0].children[1].textContent,'0 rpm');
 assert.equal(fields[2].textContent,'Unavailable');
 window.dispatchEvent(event('tabloh-obd-readings',{connected:false,rows:[]}));
 assert.equal(fields[1].textContent,'Unavailable');
 doc.body.dataset.cockpitGauge='pro-minimal';
 doc.dispatchEvent(event('tabloh-cockpit-theme-changed'));
 assert.equal(dial.children.length,1);
 assert.equal(dial.dataset.approvedSpeedometer,'pro-minimal');
 doc.hidden=true;
 doc.dispatchEvent(event('visibilitychange'));
 assert.equal(fields[0].textContent,'Unavailable');
 assert.equal(dial.children[0].dataset.available,'false');
});
