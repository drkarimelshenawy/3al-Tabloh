'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const ROOT=require('node:path').join(__dirname,'..');
const stationSource=fs.readFileSync(ROOT+'/cockpit/media-radio.js','utf8');
class Element extends EventTarget {
 constructor(doc,tag){super();this.ownerDocument=doc;this.tagName=tag;this.children=[];this.dataset={};this.attrs=new Map();this.textContent='';this.value='';this.classList=new Set();this.classList.remove=this.classList.delete.bind(this.classList);this.paused=true;}
 append(...items){this.children.push(...items);}
 replaceChildren(...items){this.children=items;}
 setAttribute(k,v){this.attrs.set(k,String(v));}
 getAttribute(k){return this.attrs.get(k)??null;}
 toggleAttribute(k,on){if(on)this.attrs.set(k,'');else this.attrs.delete(k);}
 focus(){}
}
function fixture(){
 const doc=new EventTarget();doc.hidden=false;doc.documentElement={lang:'en'};doc.body={dataset:{}};
 doc.createElement=tag=>new Element(doc,tag);doc.createElementNS=(_,tag)=>doc.createElement(tag);
 const ids=new Map(['media-radio','mediaPlayer','localMediaPanel','media-radio-panel'].map(id=>[id,doc.createElement(id)]));
 doc.getElementById=id=>ids.get(id);
 const root=new EventTarget(),player=ids.get('mediaPlayer'),store=new Map(),calls=[];
 const state={loaded:false};
 const timers=new Map();let tid=0;
 Object.assign(root,{document:doc,URL,Event,navigator:{onLine:true},queueMicrotask,requestAnimationFrame:queueMicrotask,
  setTimeout(fn){const key=++tid;timers.set(key,fn);return key;},clearTimeout(key){timers.delete(key);},
  localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});
 player.play=async()=>{calls.push(['play',player.getAttribute('src')]);player.paused=false;player.dispatchEvent(new Event('play'));};
 player.pause=()=>{calls.push(['pause',player.getAttribute('src')]);player.paused=true;player.dispatchEvent(new Event('pause'));};
 player.load=()=>calls.push(['reload',player.getAttribute('src')]);
 root.TablohNativeLocal={read:()=>state,async command(action){calls.push([action,'native']);state.loaded=false;}};
 root.TablohLocalMedia={setRadio(entry){assert.equal(state.loaded,false);calls.push(['load',entry.url]);player.dataset.kind='radio';player.dataset.name=entry.name;player.setAttribute('src',entry.url);player.paused=true;root.dispatchEvent(new Event('tabloh-radio-source'));return true;}};
 vm.runInNewContext(stationSource,root);doc.dispatchEvent(new Event('DOMContentLoaded'));
 return {doc,root,player,calls,ids,state,timers};
}
test('passive radio mount, explicit Play and Next, moving/offline gating, and cleanup',async()=>{
 const {doc,root,player,calls,ids,state}=fixture();
 const a={name:'Alpha FM',url:'https://example.net/alpha'},b={name:'Beta FM',url:'https://example.net/beta'};
 root.TablohRadio.write(root.localStorage,{favorites:[a,b],last:a});
 const tile=doc.createElement('article'),cleanup=root.TablohRadio.mountWidget(tile);
 const [text,tools]=tile.children;const [previous,primary,next,settings]=tools.children;
 assert.equal(text.children[0].textContent,'Alpha FM');
 assert.deepEqual(calls,[]);
 state.loaded=true;primary.onclick();await new Promise(setImmediate);
 assert.deepEqual(calls,[['stop','native'],['load',a.url],['play',a.url]]);
 player.dispatchEvent(new Event('playing'));
 assert.equal(text.children[1].textContent,'Live');
 assert.equal(primary.getAttribute('aria-label'),'Pause radio');
 next.onclick();assert.deepEqual(calls.slice(-2),[['load',b.url],['play',b.url]]);
 doc.body.dataset.drivingSafety='active';const len=calls.length;
 previous.onclick();settings.onclick();assert.equal(ids.get('localMediaPanel').open,undefined);assert.equal(calls.length,len);
 primary.onclick();assert.equal(player.paused,true); // safe pause while moving
 doc.body.dataset.drivingSafety='inactive';root.navigator.onLine=false;root.dispatchEvent(new Event('offline'));
 assert.equal(text.children[1].textContent,'Offline');primary.onclick();assert.equal(player.paused,true);
 root.navigator.onLine=true;root.dispatchEvent(new Event('online'));assert.equal(player.paused,true); // never restarts
 settings.onclick();assert.equal(ids.get('localMediaPanel').open,true);assert.equal(ids.get('media-radio-panel').open,true);
 cleanup();assert.equal(tile.children.length,0);assert.equal(tile.classList.has('board-radio-widget'),false);
});
test('empty state opens existing station chooser, never creates an audio element',()=>{
 const {doc,root,calls,ids}=fixture();
 const tile=doc.createElement('article');root.TablohRadio.mountWidget(tile);
 assert.equal(tile.children[0].children[0].textContent,'Choose a station');
 tile.children[1].children[1].onclick();
 assert.equal(ids.get('media-radio-panel').open,true);
 assert.deepEqual(calls,[]);
});
test('Drive authored/saved frames preserve all old slots and append hidden widgets',()=>{
 const d=require('../cockpit/theme-board-definition.js');
 for(const theme of Object.values(d.themes)){
  const cfg=theme.surfaces.drive;if(!cfg)continue; const base=cfg.cards.map(c=>c.id),after=d.catalogue(cfg,'drive').map(c=>c.id);
  const old=after.filter(id=>!['radio','maquette'].includes(id));
  assert.equal(after.indexOf('radio'),old.length);assert.equal(after.at(-1),'maquette');
  for(const p of [...Object.values(cfg.presets),...Object.values(cfg.guidance||{})]){
   const frame={...p,tones:{radio:'#112233'},variants:{}};
   const migrated=d.migrateFrame(frame,base,after,()=> '2/2/5/5');
   assert.deepEqual(migrated.cells.slice(0,base.length),p.cells);
   assert.deepEqual(migrated.hidden,[...p.hidden,...after.filter(id=>!base.includes(id))]);
   assert.equal(migrated.tones.radio,'#112233');
  }
  const cells=old.map((_,i)=>String(i));
  const migrated=d.migrateFrame({cells,hidden:[]},old,after,()=> '2/2/5/5');
  assert.deepEqual(migrated.cells.slice(0,old.length),cells);
  assert.deepEqual(migrated.hidden,['radio','maquette']);
 }
});
test('legacy AutoHome arrays migrate without losing native widget positions, providers or orientation data',()=>{
 const p=require.resolve('../cockpit/pro-autohome-layout.js'),d=require.resolve('../cockpit/theme-board-definition.js');
 const native=['app-widget-1','app-widget-2','app-widget-3'];
 global.TablohAndroidWidgets={available:()=>true,ids:native};
 delete require.cache[p];delete require.cache[d];
 try{
  const {migrateTemplate}=require(p);
  const oldNative={cells:Array.from({length:14},(_,i)=>String(i)),hidden:['clock'],spaces:[],variants:{},widgets:{'app-widget-1':{appWidgetId:17}}};
  const upgraded=migrateTemplate(oldNative);
  assert.deepEqual(upgraded.cells.slice(0,14),oldNative.cells);
  assert.deepEqual(upgraded.hidden,['clock','radio','maquette','drive-mode']);
  assert.equal(upgraded.widgets['app-widget-1'].appWidgetId,17);
  assert.equal(migrateTemplate(upgraded),upgraded);
  const beforeDrive={...upgraded,cells:upgraded.cells.slice(0,-1),hidden:upgraded.hidden.filter(id=>id!=='drive-mode')};
  const withDrive=migrateTemplate(beforeDrive);
  assert.deepEqual(withDrive.cells.slice(0,-1),beforeDrive.cells);
  assert.deepEqual(withDrive.hidden,[...beforeDrive.hidden,'drive-mode']);
  assert.deepEqual(withDrive.widgets,beforeDrive.widgets);
  const oldWeb={cells:oldNative.cells.slice(0,11),hidden:['clock'],spaces:[]};
  const restored=migrateTemplate(oldWeb);
  assert.deepEqual(restored.hidden,['clock',...native,'radio','maquette','drive-mode']);
  const recentWeb={cells:[...oldWeb.cells,'radio-cell','maquette-cell'],hidden:[],spaces:[]};
  const restoredRecent=migrateTemplate(recentWeb);
  assert.deepEqual(restoredRecent.hidden,[...native,'drive-mode']);
  assert.deepEqual(restoredRecent.cells.slice(-3,-1),['radio-cell','maquette-cell']);
 }finally{delete global.TablohAndroidWidgets;delete require.cache[p];delete require.cache[d];}
});
