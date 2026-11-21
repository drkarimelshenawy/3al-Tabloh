'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
function fakeDom(){
 const nodes=new Map();
 class Element{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.events={};this.disabled=false;this.hidden=false;this.textContent='';this.value='';this.attrs={};}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  addEventListener(name,fn){this.events[name]=fn;}
  getAttribute(name){return this.attrs[name]||null;}
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Element(id));return nodes.get(id)};
 get('demoScenario').value='faults';
 get('nativeType').value='classic';
 get('nativePanel').hidden=true;
 const document={
  getElementById:get,
  createElement:tag=>new Element(tag),
  querySelectorAll:()=>[],
  documentElement:{lang:'ar',dir:'rtl'},
  hidden:false,
  addEventListener:()=>{}
 };
 const context={document,window:{addEventListener:()=>{}},navigator:{},isSecureContext:true,
  setInterval:()=>1,clearInterval:()=>{},AlTablohOBDNative:{available:()=>false},
  AlTablohOBDTransport:{connect:()=>{throw Error('Real connection must not be used in simulation')}}};
 context.globalThis=context;
 for(const script of ['obd/obd-core.js','obd/obd-virtual.js','obd/obd.js'])vm.runInNewContext(read(script),context,{filename:script});
 return {get,context};
}
function collectText(node){return String(node.textContent||'')+' '+node.children.map(collectText).join(' ')}
test('UI can connect to simulated CAN vehicle, show PID readings, MIL and real-code shapes',async()=>{
 const {get}=fakeDom();
 assert.equal(get('nativePanel').hidden,true);
 await get('demoConnect').events.click();
 assert.match(get('device').textContent,/SIMULATED/);
 assert.equal(get('demoBanner').hidden,false);
 assert.equal(get('readLive').disabled,false);
 await get('readLive').events.click();
 assert.equal(get('liveResults').children.length,13);
 assert.match(collectText(get('liveResults')), /1726/);
 assert.match(collectText(get('liveResults')), /12.35/);
 assert.match(get('capabilityInfo').textContent,/14 \/ 14/);
 await get('readReadiness').events.click();
 assert.match(collectText(get('monitorResults')), /2/);
 await get('readCodes').events.click();
 const codes=collectText(get('codeResults'));
 for(const code of ['P0133','P0420','P0300'])assert.ok(codes.includes(code),codes);
 assert.match(get('status').textContent,/محاكاة/);
 await get('disconnect').events.click();
 assert.equal(get('demoBanner').hidden,true);
 assert.equal(get('readCodes').disabled,true);
});
test('malformed virtual DTC is never presented as a clean scan',async()=>{
 const {get}=fakeDom();get('demoScenario').value='malformed';
 await get('demoConnect').events.click();
 await get('readCodes').events.click();
 const result=collectText(get('codeResults'));
 assert.match(result,/غير مكتمل/);
 assert.ok(!result.includes('P0133'));
});
test('legacy protocol synthetic car is readable without CAN DTC count byte',async()=>{
 const {get}=fakeDom();get('demoScenario').value='legacy';
 await get('demoConnect').events.click();
 await get('readCodes').events.click();
 assert.match(collectText(get('codeResults')),/P0300/);
 await get('readReadiness').events.click();
 assert.match(collectText(get('monitorResults')), /1/);
});
