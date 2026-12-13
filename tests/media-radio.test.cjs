'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {KEY,MAX,WAIT_MS,station,categorized,filterStations,read,write}=require('../cockpit/media-radio.js');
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
 constructor(){super();this.children=[];this.dataset={};this.attrs={};this.value='';this.paused=true;this.plays=0;this.loads=0;this.loop=false}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 setAttribute(k,v){this.attrs[k]=v}
 getAttribute(k){return this.attrs[k]}
 removeAttribute(k){delete this.attrs[k]}
 set src(value){this.attrs.src=value}
 play(){this.plays++;this.paused=false;if(this.blockPlay)return this.blockPlay();this.dispatchEvent(new Event('playing'));return Promise.resolve()}
 pause(){this.paused=true;this.dispatchEvent(new Event('pause'))}
 load(){this.loads++}
}
test('actual form restores only fields, stops native audio before selecting, plays by explicit click, and unloads',async()=>{
 const root=new EventTarget(),doc=new EventTarget(),ids=Object.fromEntries(['mediaPlayer','mediaLocalFile','mediaStatus','mediaClear','mediaSpeed','mediaRepeat','media-radio'].map(id=>[id,new Node()]));
 const player=ids.mediaPlayer;let nativeLoaded=true,stops=0,timerSeq=0;const map=new Map(),timers=new Map();
 map.set(KEY,JSON.stringify({last:{name:'News',url:sample},favorites:[{name:'قرآن',url:'https://sound.example.com/arabic',genre:'quran',language:'ar',country:'القَاهره'}]}));
 Object.assign(doc,{hidden:false,body:new Node(),documentElement:{lang:'en'},createElement:()=>new Node(),getElementById:id=>ids[id]});
 Object.assign(root,{document:doc,localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},URL,CustomEvent,
  setTimeout:(cb,ms)=>{assert.equal(ms,WAIT_MS);timers.set(++timerSeq,cb);return timerSeq},clearTimeout:id=>timers.delete(id),
  TablohNativeLocal:{read:()=>({loaded:nativeLoaded}),command:async action=>{assert.equal(action,'stop');stops++;nativeLoaded=false}}});
 const ctx=vm.createContext(root);
 for(const name of ['local-media','media-radio'])vm.runInContext(fs.readFileSync(require.resolve('../cockpit/'+name+'.js'),'utf8'),ctx);
 doc.dispatchEvent(new Event('DOMContentLoaded'));
 const [,filters,presets,,address,fields,row,status]=ids['media-radio'].children,[load,play,stop]=row.children;
 const [search,genreFilter,languageFilter]=filters.children;
 const [country,category,language]=fields.children;
 assert.equal(presets.children.length,3);
 search.value='القاهره';search.dispatchEvent(new Event('input'));
 assert.equal(presets.children[1].value,'https://sound.example.com/arabic');assert.equal(presets.children.length,2);
 genreFilter.value='news';genreFilter.dispatchEvent(new Event('change'));assert.equal(presets.children.length,1);
 genreFilter.value='quran';languageFilter.value='ar';genreFilter.dispatchEvent(new Event('change'));assert.equal(presets.children.length,2);
 presets.value=presets.children[1].value;presets.dispatchEvent(new Event('change'));
 assert.deepEqual([country.value,category.value,language.value],['القَاهره','quran','ar']);
 search.value='';genreFilter.value='';languageFilter.value='';search.dispatchEvent(new Event('input'));assert.equal(presets.children.length,3);
 presets.value=sample;presets.dispatchEvent(new Event('change'));
 assert.equal(address.value,sample);assert.equal(player.getAttribute('src'),undefined);assert.equal(stops,0);
 doc.body.dataset.drivingSafety='active';load.dispatchEvent(new Event('click'));assert.equal(stops,0);
 doc.body.dataset.drivingSafety='parked';load.dispatchEvent(new Event('click'));
 await new Promise(setImmediate);
 assert.equal(stops,1);assert.equal(player.getAttribute('src'),sample);
 assert.equal(player.plays,0);assert.equal(ids.mediaRepeat.disabled,true);
 play.dispatchEvent(new Event('click'));assert.equal(player.plays,1);assert.equal(player.paused,false);
 assert.equal(timers.size,0);
 player.readyState=3;player.dispatchEvent(new Event('stalled'));assert.equal(timers.size,0,'buffered audio may continue after a network stall');
 player.readyState=2;player.dispatchEvent(new Event('waiting'));
 const deadline=[...timers.keys()][0];assert.ok(deadline);
 player.dispatchEvent(new Event('stalled'));
 assert.deepEqual([...timers.keys()],[deadline],'repeated stalls must not postpone the timeout');
 const expire=timers.get(deadline);timers.delete(deadline);expire();
 assert.equal(player.paused,true);
 assert.equal(player.plays,1,'timeout must not reconnect on its own');assert.equal(play.textContent,'Retry stream');
 assert.match(status.textContent,/timed out/);
 const loadsBeforeRetry=player.loads;
 play.dispatchEvent(new Event('click'));
 assert.equal(player.plays,2);assert.equal(player.loads,loadsBeforeRetry+1);
 assert.equal(timers.size,0);assert.match(status.textContent,/playing/i);
 root.navigator={onLine:false};root.dispatchEvent(new Event('offline'));
 assert.equal(player.paused,true);assert.equal(play.disabled,true);assert.equal(player.plays,2);
 root.navigator.onLine=true;root.dispatchEvent(new Event('online'));
 assert.equal(play.disabled,false);assert.equal(player.plays,2);assert.match(status.textContent,/Retry/);
 play.dispatchEvent(new Event('click'));assert.equal(player.plays,3);
 player.pause();
 let rejectOld;
 player.blockPlay=()=>new Promise((resolve,reject)=>{rejectOld=reject});
 play.dispatchEvent(new Event('click'));assert.equal(timers.size,1);
 stop.dispatchEvent(new Event('click'));assert.equal(player.getAttribute('src'),undefined);assert.equal(player.paused,true);assert.equal(ids.mediaRepeat.disabled,false);
 rejectOld(Error('outdated network result'));await new Promise(setImmediate);
 assert.equal(timers.size,0);assert.equal(status.textContent,'Stream stopped.');
});

test('classifications are backward compatible, bounded, and searchable in Arabic and English',()=>{
 const sample2='https://sound.example.com/quran';
 const raw={last:{name:'News',url:sample},favorites:[
  {name:'الإذاعة',url:sample2,country:'الإسماعيلية',genre:'quran',language:'ar'},
  {name:'Jazz Hour',url:sample+'2',country:'EG',genre:'music',language:'en'},
  {name:'Uncategorized',url:sample+'3',language:'unknown',genre:'unknown'}
 ]};
 assert.deepEqual(categorized('Old station',sample),{name:'Old station',url:sample});
 assert.equal(filterStations(raw,{query:'الاسماعيلية Quran',language:'ar'}).map(x=>x.url).join(''),sample2);
 assert.equal(filterStations(raw,{query:'jazz',genre:'music',language:'en'}).length,1);
 assert.equal(filterStations(raw,{query:'Egypt News'}).length,0);
 assert.equal(filterStations(raw,{genre:'unknown'}).length,0);
 assert.equal(filterStations(raw).length,4);
});
