const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {test}=require('node:test');
const vm=require('node:vm');
const file=resolve(__dirname,'../cockpit/approved-speedometers.js');
const m=require(file);
test('all ten approved faces share one progressive, equally-labeled 0 to 200 scale',()=>{
 assert.equal(m.ids.length,10);
 assert.deepEqual(m.numerals,[0,20,40,60,80,100,120,160,200]);
 const pointer=[],numberOnly=[];
 for(const id of m.ids){
  const angles=m.numerals.map(speed=>m.cursorPosition(id,speed));
  if(angles[0]===null){
   numberOnly.push(id);
   assert.ok(angles.every(angle=>angle===null),id+' draws no cursor, so it must draw none at any numeral');
   assert.equal(m.cursorPosition(id,null),null);
   continue;
  }
  pointer.push(id);
  const interval=angles[1]-angles[0];
  assert.ok(interval>0);
  assert.ok(angles.slice(1).every((angle,index)=>Math.abs(angle-angles[index]-interval)<1e-5));
  assert.equal(m.cursorPosition(id,205),m.cursorPosition(id,200));
  assert.equal(m.cursorPosition(id,null),null);
 }
 assert.equal(pointer.length,8,'eight faces draw a pointer');
 assert.deepEqual(numberOnly,['pro-digital','pro-minimal'],'the two number-only faces draw none');
 assert.deepEqual(m.state(120),{value:120,scaleValue:120,fraction:.75});
 assert.deepEqual(m.state(205),{value:205,scaleValue:200,fraction:1});
 assert.deepEqual(m.state(0),{value:0,scaleValue:0,fraction:0});
 for(const value of [null,NaN,Infinity,undefined,-1,'80']){
  assert.deepEqual(m.state(value),{value:null,scaleValue:null,fraction:null});
 }
});
class Element {
 constructor(){this.children=[];this.dataset={};this.attrs={};this.style={setProperty(){}};}
 append(...entries){entries.forEach(child=>{child.parent=this;this.children.push(child);});}
 setAttribute(key,value){this.attrs[key]=value;}
 toggleAttribute(key,on){if(on)this.attrs[key]='';else delete this.attrs[key];}
 remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}
}
function harness(){
 const docEvents={},winEvents={},dial=new Element(),body=new Element(),container=new Element();
 const doc={body,readyState:'complete',createElement:()=>new Element(),createElementNS:()=>new Element(),querySelector:()=>dial,addEventListener:(type,callback)=>docEvents[type]=callback};
 const win={document:doc,addEventListener:(type,callback)=>winEvents[type]=callback};
 vm.runInNewContext(readFileSync(file,'utf8'),win);
 return {docEvents,winEvents,dial,body,container,api:win.TablohApprovedSpeedometers};
}
test('preview number and arc are isolated from real speed, legacy choices, and saved state',()=>{
 const h=harness();
 assert.equal(h.api.mount('classic',h.container),null);
 assert.equal(h.container.children.length,0);
 const face=h.api.mount('blue-hud',h.container), wrapper=h.container.children[0], frame=wrapper.children[0];
 const digit=frame.children[1].children[0];
 assert.equal(digit.textContent,'—');
 assert.equal(wrapper.dataset.available,'false');
 face.setSpeed(0);
 assert.equal(digit.textContent,'0');
 assert.equal(wrapper.dataset.available,'true');
 face.setSpeed(205);
 assert.equal(digit.textContent,'205');
 assert.equal(wrapper.dataset.overScale,'true');
 h.winEvents['tabloh-speed']({detail:{source:'gps',kmh:34}});
 assert.equal(digit.textContent,'205');
 assert.equal(h.dial.children.length,0);
 face.destroy();
 assert.equal(h.container.children.length,0);
});
test('Drive Mode face switches immediately and retains the existing source-owned readout',()=>{
 const h=harness();
 const original=new Element();original.textContent='103';h.dial.append(original);
 h.body.dataset.runtime='drive';
 h.body.dataset.cockpitGauge='track-sport';
 h.docEvents['tabloh-cockpit-ready']();
 assert.equal(h.dial.dataset.approvedSpeedometer,'track-sport');
 assert.equal(h.dial.children[1].dataset.available,'false');
 h.winEvents['tabloh-speed']({detail:{source:'obd',kmh:103}});
 assert.equal(h.dial.children[1].dataset.available,'true');
 h.body.dataset.cockpitGauge='road-sport';
 h.docEvents['tabloh-cockpit-theme-changed']();
 assert.equal(h.dial.children.length,2);
 assert.equal(h.dial.children[1].dataset.face,'road-sport');
 assert.equal(h.dial.children[1].dataset.available,'true');
 h.winEvents['tabloh-speed']({detail:{source:'none',kmh:0}});
 assert.equal(h.dial.children[1].dataset.available,'false');
 assert.equal(h.dial.children[0],original);
 assert.equal(original.textContent,'103');
 h.body.dataset.cockpitGauge='classic';
 h.docEvents['tabloh-cockpit-theme-changed']();
 assert.equal(h.dial.children.length,1);
 assert.equal(h.dial.dataset.approvedSpeedometer,undefined);
});
