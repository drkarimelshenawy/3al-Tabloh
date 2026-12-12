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
 constructor(tag){super();this.tagName=tag;this.isConnected=false;this.children=[];this.dataset={};this.paused=true}
 append(...nodes){for(const n of nodes){this.children.push(n);n.isConnected=true}}
 replaceChildren(){this.children=[]}
 setAttribute(){}
 removeAttribute(name){delete this[name]}
 load(){}
 pause(){this.paused=true}
 play(){if(this.rejectPlay)return Promise.reject(Error('blocked'));this.paused=false;return Promise.resolve()}
}
function page(){
 const root=new EventTarget(),doc=new EventTarget(),body=new Element('body'),music=new Element('audio'),streams=new Element('section'),leases=[],revoked=[];
 let levels={music:70,adhan:90,alerts:100};
 Object.assign(doc,{documentElement:{lang:'en'},body,createElement:tag=>new Element(tag),getElementById:id=>({
  mediaPlayer:music,'media-streams':streams,mediaAdhan:body.children.find(x=>x.id==='mediaAdhan')
 })[id]});
 Object.assign(root,{document:doc,localStorage:{getItem:()=>JSON.stringify(levels)},CustomEvent,clearTimeout,setTimeout,
  URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:x=>revoked.push(x)}, TablohNativeLocal:{interruptionGain:async(...a)=>leases.push(a)}});
 const context=vm.createContext(root);
 for(const name of ['media-levels','media-streams'])vm.runInContext(fs.readFileSync(require.resolve('../cockpit/'+name+'.js'),'utf8'),context);
 doc.dispatchEvent(new Event('DOMContentLoaded'));
 const [picker,play,stop]=streams.children[1].children;
 picker.files=[{name:'adhan.mp3',type:'audio/mpeg',size:403}];
 return {root,doc,music,leases,revoked,play,stop,adhan:()=>doc.getElementById('mediaAdhan'),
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
