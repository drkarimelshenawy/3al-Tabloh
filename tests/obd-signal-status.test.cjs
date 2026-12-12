'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {obdSignal,obdReading,metrics}=require('../cockpit/sensor-summary.js');
const now=12000;
const make=(pid,value,unit,timestamp=now,source='obd-mode01-response')=>({pid,timestamp,reading:{pid,value,unit,source}});
test('adapter connectivity does not equal live data',()=>{
 assert.equal(obdSignal(null,now),'off');
 assert.equal(obdSignal({connected:false,rows:[make('0D',0,'km/h')]},now),'off');
 assert.equal(obdSignal({connected:true,rows:[]},now),'weak');
 assert.equal(obdSignal({connected:true,rows:[make('0D',0,'km/h',now,'mock')]},now),'weak');
 assert.equal(obdSignal({connected:true,rows:[make('0D',0,'km/h')]},now),'good');
});
test('future, stale, wrong unit and absurd data do not present as fresh',()=>{
 for(const row of [make('05',90,'°C',now+1),make('05',90,'°C',now-5001),make('05',90,'V'),make('05',1000,'°C')]){
  assert.equal(obdSignal({connected:true,rows:[row]},now),'weak');
 }
 const session={connected:true,rows:[make('05',90,'°C',now-5000)]};
 assert.equal(obdSignal(session,now),'good');assert.equal(obdSignal(session,now+1),'weak');
});
test('a PID already observed is not mislabeled unsupported when its reading expires',()=>{
 const rpm=metrics.find(metric=>metric[0]==='0C');
 const coverage={connected:true,pidDiscoveryComplete:true,supportedPids:['0D'],observedPids:['0C']};
 assert.equal(obdReading(rpm,{connected:true,rows:[]},coverage,now).status,'unavailable');
 assert.equal(obdReading(rpm,{connected:true,rows:[]},{...coverage,observedPids:[]},now).status,'unsupported');
});
test('shared header expires a live signal, resets on vehicle change, and remains local',()=>{
 const source=fs.readFileSync(require.resolve('../cockpit/sensor-summary.js'),'utf8');
 for(const runtime of ['drive','autohome']){
  const events={},dom={},timers=new Map(),badge={dataset:{},setAttribute(k,v){this[k]=v}};
  let time=now,seq=0;
  const document={hidden:false,body:{dataset:{runtime}},documentElement:{lang:'en'},
   querySelector:selector=>selector.includes('[data-obd-signal]')?badge:null,
   addEventListener:(name,fn)=>{(dom[name]??=[]).push(fn)}};
  vm.runInNewContext(source,{document,Date:class extends Date{static now(){return time}},
   addEventListener:(name,fn)=>{(events[name]??=[]).push(fn)},queueMicrotask:fn=>fn(),
   setTimeout(fn){timers.set(++seq,fn);return seq},clearTimeout(id){timers.delete(id)}});
  dom['tabloh-cockpit-ready'].forEach(fn=>fn());
  const emit=(name,detail)=>events[name].forEach(fn=>fn({detail}));
  assert.equal(badge.dataset.proSignal,'off');
  emit('tabloh-obd-readings',{connected:true,rows:[make('0D',0,'km/h')]});
  assert.equal(badge.dataset.proSignal,'good');assert.equal(badge['aria-label'],'OBD: Fresh readings');
  time+=5001;
  for(const [key,fn] of [...timers])if(timers.delete(key))fn();
  assert.equal(badge.dataset.proSignal,'weak');assert.equal(timers.size,0);
  emit('tabloh-active-vehicle');
  assert.equal(badge.dataset.proSignal,'off');
  document.hidden=true;emit('tabloh-obd-readings',{connected:true,rows:[make('0D',0,'km/h',time)]});
  assert.equal(badge.dataset.proSignal,'off');
 }
});
