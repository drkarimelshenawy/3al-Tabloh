'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const restore=require('../cockpit/media-session-restore.js');
const at=Date.UTC(2026,11,12,9);
test('a session snapshot keeps the last source, track, position, repeat and shuffle',()=>{
 const state=restore.snapshot({source:'app',track:{id:'t1',name:'Song'},positionMs:61000,repeat:'one',shuffle:true,playing:true},at);
 assert.equal(restore.KEY,'3al-tabloh:media-session:v1');
 assert.deepEqual(state,{version:1,source:'app',track:{id:'t1',name:'Song'},positionMs:61000,repeat:'one',shuffle:true,playing:true,at});
});
test('junk is normalised instead of trusted',()=>{
 const state=restore.snapshot({source:'elsewhere',track:{id:'  t2  ',name:'x\u202eevil'},positionMs:-5,repeat:'loop',shuffle:'yes',playing:'yes'},0);
 assert.equal(state.source,'local');
 assert.equal(state.track.id,'t2');
 assert.equal(state.track.name,'xevil');
 assert.equal(state.positionMs,0);
 assert.equal(state.repeat,'off');
 assert.equal(state.shuffle,false);
 assert.equal(state.playing,false);
 assert.ok(state.at>0);
});
test('saved state never becomes an automatic playback command',()=>{
 assert.equal(restore.restore(null).action,'nothing');
 const state=restore.snapshot({source:'app',track:{id:'t1',name:'S'},playing:true},at);
 const result=restore.restore(state);
 assert.equal(result.action,'summary');
 assert.equal(result.state.playing,false);
 assert.equal(restore.shouldAutoplay(state),false);
});
test('session observation actually captures source, bookmark and current native settings',()=>{
 const native={loaded:true,id:'opaque-01',canSeek:true,durationMs:100000,repeat:true,shuffle:true};
 const saved=restore.fromEvent({source:'local',id:'android-opaque-01',title:'Music',positionMs:41000,playing:true},native,at);
 assert.equal(saved.source,'local');assert.equal(saved.positionMs,41000);assert.equal(saved.repeat,'all');assert.equal(saved.shuffle,true);
 assert.equal(restore.fromEvent({id:'content://provider/private.mp3'},native,at),null);
 assert.equal(restore.normalize({source:'local',track:{id:'content://provider/private.mp3'}}).track.id,'');
});
test('bookmark can seek only the paused matching native item while parked',()=>{
 const state=restore.snapshot({source:'local',track:{id:'android-opaque-01',name:'S'},positionMs:70000,playing:true},at);
 const native={loaded:true,id:'opaque-01',canSeek:true,durationMs:40000};
 assert.equal(restore.restore(state,{native}).action,'seek-paused');
 assert.equal(restore.restore(state,{native}).positionMs,39999);
 assert.equal(restore.restore(state,{native}).state.playing,false);
 for(const n of [null,{...native,id:'other'},{...native,error:'PLAYBACK_UNAVAILABLE'}])
  assert.equal(restore.restore(state,{native:n}).action,'reselect');
 assert.equal(restore.restore(state,{native:{...native,playWhenReady:true}}).action,'already-playing');
 assert.equal(restore.restore(state,{native:{...native,canSeek:false}}).action,'manual-play');
 assert.equal(restore.restore(state,{native,parked:false}).action,'park-first');
});

test('restore panel renders a bookmark without touching player until explicit click',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 class Node extends EventTarget{
  constructor(){super();this.children=[];this.dataset={}}
  setAttribute(){}
  append(child){this.children.push(child)}
  replaceChildren(){this.children=[]}
 }
 const doc=new EventTarget(),root=new EventTarget(),host=new Node(),calls=[];
 Object.assign(doc,{hidden:false,body:new Node(),documentElement:{lang:'en'},getElementById:id=>id==='media-restore'?host:null,createElement:()=>new Node()});
 const saved=restore.snapshot({source:'local',track:{id:'android-opaque-01',name:'Song'},positionMs:41000,playing:true},at);
 const store=new Map([[restore.KEY,JSON.stringify(saved)]]);
 Object.assign(root,{document:doc,localStorage:{getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)},
  TablohNativeLocal:{read:()=>({loaded:true,id:'opaque-01',canSeek:true,durationMs:100000}),
   command:async(action,args)=>{calls.push([action,args.expectedId,args.positionMs])}}});
 vm.runInContext(fs.readFileSync(require.resolve('../cockpit/media-session-restore.js'),'utf8'),vm.createContext(root));
 doc.dispatchEvent(new Event('DOMContentLoaded'));
 assert.deepEqual(calls,[]);assert.match(host.children[0].textContent,/Song · 0:41/);
 host.children.find(el=>el.id==='media-restore-position').dispatchEvent(new Event('click'));
 await new Promise(setImmediate);
 assert.deepEqual(calls,[['restorePosition','opaque-01',41000]]);
 assert.match(host.children[0].textContent,/Playback remains manual/);
});
