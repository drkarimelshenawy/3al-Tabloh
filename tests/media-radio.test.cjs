'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {KEY,MAX,station,read,write}=require('../cockpit/media-radio.js');
const sample='https://sound.example.com/live';
test('accept direct HTTPS and reject insecure, authenticated, non-public-style or tokenised addresses',()=>{
 assert.deepEqual(station('News',sample),{name:'News',url:sample});
 for(const value of ['http://sound.example.com/live','//sound.example.com/live','https://user:pass@sound.example.com/live',
 'https://localhost/a','https://127.0.0.1/a','https://[::1]/a','https://stream.local/a','https://sound.example.com:8080/a',
 'https://sound.example.com/live?token=x','https://sound.example.com/live#foo','https://sound.example.com/./a b','javascript:alert(1)']){
  assert.equal(station('test',value),null,value);
 }
});
test('local favourites stay bounded, deduplicated and reject invalid rows on restoration',()=>{
 const map=new Map(),store={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)};
 const favorites=[{name:'A',url:sample},{name:'B',url:sample},{name:'bad',url:'file:///tmp'},
  ...Array.from({length:30},(_,i)=>({name:'Stream '+i,url:sample+i}))];
 assert.equal(write(store,{favorites,last:favorites[0]}),true);
 assert.equal(read(store).favorites.length,MAX);
 assert.deepEqual(read(store).last,{name:'A',url:sample});
});
class Node extends EventTarget{
 constructor(){super();this.children=[];this.dataset={};this.attrs={};this.value='';this.paused=true;this.plays=0;this.loop=false}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 setAttribute(k,v){this.attrs[k]=v}
 getAttribute(k){return this.attrs[k]}
 removeAttribute(k){delete this.attrs[k]}
 set src(value){this.attrs.src=value}
 play(){this.plays++;this.paused=false;this.dispatchEvent(new Event('playing'));return Promise.resolve()}
 pause(){this.paused=true;this.dispatchEvent(new Event('pause'))}
 load(){}
}
test('actual form restores only fields, stops native audio before selecting, plays by explicit click, and unloads',async()=>{
 const root=new EventTarget(),doc=new EventTarget(),ids=Object.fromEntries(['mediaPlayer','mediaLocalFile','mediaStatus','mediaClear','mediaSpeed','mediaRepeat','media-radio'].map(id=>[id,new Node()]));
 const player=ids.mediaPlayer;let nativeLoaded=true,stops=0;const map=new Map();
 map.set(KEY,JSON.stringify({last:{name:'News',url:sample}}));
 Object.assign(doc,{hidden:false,body:new Node(),documentElement:{lang:'en'},createElement:()=>new Node(),getElementById:id=>ids[id]});
 Object.assign(root,{document:doc,localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},URL,CustomEvent,
  TablohNativeLocal:{read:()=>({loaded:nativeLoaded}),command:async action=>{assert.equal(action,'stop');stops++;nativeLoaded=false}}});
 const ctx=vm.createContext(root);
 for(const name of ['local-media','media-radio'])vm.runInContext(fs.readFileSync(require.resolve('../cockpit/'+name+'.js'),'utf8'),ctx);
 doc.dispatchEvent(new Event('DOMContentLoaded'));
 const [, , ,address,row]=ids['media-radio'].children,[load,play,stop]=row.children;
 assert.equal(address.value,sample);assert.equal(player.getAttribute('src'),undefined);assert.equal(stops,0);
 doc.body.dataset.drivingSafety='active';load.dispatchEvent(new Event('click'));assert.equal(stops,0);
 doc.body.dataset.drivingSafety='parked';load.dispatchEvent(new Event('click'));
 await new Promise(setImmediate);
 assert.equal(stops,1);assert.equal(player.getAttribute('src'),sample);
 assert.equal(player.plays,0);assert.equal(ids.mediaRepeat.disabled,true);
 play.dispatchEvent(new Event('click'));assert.equal(player.plays,1);assert.equal(player.paused,false);
 stop.dispatchEvent(new Event('click'));assert.equal(player.getAttribute('src'),undefined);assert.equal(player.paused,true);assert.equal(ids.mediaRepeat.disabled,false);
});
