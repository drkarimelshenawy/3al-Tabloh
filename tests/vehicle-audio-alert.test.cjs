'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {audibleScanTransition,scanTransition}=require('../cockpit/smart-obd-alerts.js');
const scan=(mil,vehicleId='car-1')=>({vehicleId,mil,storedDtc:[],storedPartial:false});
test('one verified off-to-on observation is audible-eligible; initial, repeated, wrong car and unknown are not',()=>{
 const knownOff=scanTransition(null,scan(false)).baseline;
 const lit=scanTransition(knownOff,scan(true));
 assert.equal(audibleScanTransition(knownOff,lit),true);
 assert.equal(audibleScanTransition(null,scanTransition(null,scan(true))),false);
 assert.equal(audibleScanTransition(lit.baseline,scanTransition(lit.baseline,scan(true))),false);
 assert.equal(audibleScanTransition(knownOff,scanTransition(knownOff,scan(true,'car-2'))),false);
 assert.equal(audibleScanTransition(knownOff,scanTransition(knownOff,scan(null))),false);
});
class Element extends EventTarget{
 constructor(tag){super();this.tag=tag;this.dataset={};this.children=[]}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(){this.children=[]}
 setAttribute(){}
}
function page({level=100}={}){
 const window=new EventTarget(),document=new EventTarget(),body=new Element('body'),streams=new Element('section'),nav=new Element('nav');
 let time=500000,count=0;const log=[],duck=[];
 class LocalDate extends Date {static now(){return time}}
 class AudioContext{
  constructor(){this.state='running';this.currentTime=0;this.destination={}}
  createOscillator(){return {frequency:{},connect(){},start(){count++},stop(){this.onended()}}}
  createGain(){return {gain:{},connect(){}}}
  close(){return Promise.resolve()}
 }
 Object.assign(document,{body,hidden:false,documentElement:{lang:'en'},createElement:tag=>new Element(tag),
  querySelector:()=>nav,getElementById:id=>id==='media-streams'?streams:null});
 Object.assign(window,{document,AudioContext,CustomEvent,Date:LocalDate,setTimeout:()=>1,clearTimeout:()=>{},
  TablohMediaLevels:{read:()=>({alerts:level,music:75}),setMusicFactor:v=>duck.push(v)},
  TablohObdProfiles:{saveAlert:async(vehicleId,record)=>log.push({vehicleId,record})}});
 const ctx=vm.createContext(window);
 for(const file of ['media-streams','smart-obd-alerts'])vm.runInContext(fs.readFileSync(require.resolve('../cockpit/'+file+'.js'),'utf8'),ctx);
 document.dispatchEvent(new Event('DOMContentLoaded'));document.dispatchEvent(new Event('tabloh-cockpit-ready'));
 const emit=(type,detail)=>window.dispatchEvent(new CustomEvent(type,{detail}));
 return {body,document,nav,log,duck,count:()=>count,advance:ms=>time+=ms,
  connect:()=>emit('tabloh-obd-capabilities',{connected:true,vehicleId:'car-1'}),
  scan:(mil,id)=>emit('tabloh-obd-scan-complete',scan(mil,id)),
  enable:()=>{const element=streams.children.flatMap(node=>node.children).find(node=>node.id==='media-vehicle-warning');element.checked=true;element.dispatchEvent(new Event('change'))}};
}
test('actual scan flow gives no sound unless opted in, and keeps the visible warning and log',()=>{
 const p=page();p.connect();p.scan(false);p.scan(true);
 assert.equal(p.count(),0);
 assert.equal(p.log.at(-1).record.severity,'warning');
 assert.match(p.nav.children[0].textContent,/Check-engine/);
});
test('actual scan chime uses the media duck/restore path only once per cooldown and not while driving',()=>{
 const p=page();p.enable();p.connect();
 p.scan(false);p.scan(true);
 assert.equal(p.count(),1);assert.deepEqual(p.duck,[.3,1]);
 p.scan(false);p.scan(true);assert.equal(p.count(),1);
 p.advance(91000);p.body.dataset.drivingSafety='active';
 p.scan(false);p.scan(true);assert.equal(p.count(),1);
 p.advance(91000);p.body.dataset.drivingSafety='parked';
 p.scan(false);p.scan(true);assert.equal(p.count(),2);
});
test('muted or hidden app never plays the alert',()=>{
 const muted=page({level:0});muted.enable();muted.connect();muted.scan(false);muted.scan(true);
 assert.equal(muted.count(),0);assert.deepEqual(muted.duck,[]);
 const hidden=page();hidden.enable();hidden.connect();hidden.scan(false);
 hidden.document.hidden=true;hidden.scan(true);assert.equal(hidden.count(),0);
});
