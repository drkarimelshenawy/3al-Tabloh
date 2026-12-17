'use strict';
// Pure geometry and input-state checks. Browser integration remains in phase2-themes.cjs.
const {originalGrids}=require('../cockpit/pro-autohome-layout.js');
function check(ok,reason){if(!ok)throw Error(reason)}
class Element {
 constructor(tag){this.tag=tag;this.nodes=[];this.attributes={};this.dataset={};this.style={setProperty(){}}}
 append(child){this.nodes.push(child)}
 replaceChildren(){this.nodes=[]}
 setAttribute(k,v){this.attributes[k]=String(v);if(k==='data-design')this.dataset.design=v}
 querySelectorAll(q){
  return this.nodes.flatMap(n=>[...(n.attributes.class===q.slice(1)?[n]:[]),...n.querySelectorAll(q)])
 }
 querySelector(q){return this.querySelectorAll(q)[0]}
}
globalThis.document={documentElement:{lang:'ar'},createElementNS:(_,tag)=>new Element(tag)};
require('../assets/signature-dials.js');
const {designs,face,update,preview}=globalThis.TablohSignatureDials;
check(designs.length===5,'expected five designs');
let grids=0,readings=0;
for(const theme of designs){
 for(const direction of ['wide','tall']){
  const seen=new Set(),slots=originalGrids[theme][direction];
  check(slots.length===7,theme+' missing slot');
  for(const area of slots){
   const [a,b,c,d]=area.split('/').map(Number);
   check(a>=1&&b>=1&&c<=13&&d<=13&&c>a&&d>b,area);
   for(let r=a;r<c;r++)for(let k=b;k<d;k++){
    const key=r+'-'+k;
    check(!seen.has(key),theme+' overlaps '+key);seen.add(key)
   }
  }
  check(seen.size===144,theme+' empty space');grids++
 }
 const host=new Element('div'),dial=face(host,theme);
 check(dial===face(host,theme),'duplicate face');
 const digits=dial.querySelector('.deck-digits'),marker=dial.querySelector('.deck-marker');
 for(const source of ['gps','obd']){
  for(const kmh of [0,1,39,79,80,81,135,199,200,230,360]){
   update(dial,{source,kmh});readings++;
   check(digits.textContent===String(kmh),theme+' speed');
   check(dial.querySelector('.deck-source').textContent===source.toUpperCase(),theme+' source');
   if(marker)check(marker.attributes.visibility==='visible'&&!/NaN|Infinity/.test(marker.attributes.transform),'marker');
   else if(theme==='horizon-touring')check(dial.querySelectorAll('.deck-tour-segment').filter(x=>x.attributes.opacity==='1').length===Math.min(20,Math.floor(kmh/10)),'touring segments');
   else check(dial.querySelectorAll('.deck-facet').filter(x=>x.attributes.opacity==='1').length===2*Math.min(20,Math.round(kmh/10)),'facets')
  }
 }
 for(const reading of [null,{kmh:-1,source:'gps'},{kmh:361,source:'gps'},{kmh:86,source:'unknown'},{kmh:NaN,source:'gps'}]){
  update(dial,reading);readings++;
  check(digits.textContent==='—','stale reading');
  if(marker)check(marker.attributes.visibility==='hidden','stale marker')
 }
 const sample=new Element('svg');
 check(preview(sample,theme,{background:'#000',ink:'#fff',accent:'#f90'}),'gallery');
 check(sample.querySelector('.deck-source').textContent==='معاينة','sample not marked');
 check(digits.textContent==='—','sample leaked into runtime')
}
check(!preview(new Element('svg'),'cm-aurora',{}),'legacy theme changed');
// Repaint translated status even when the numeric reading has not changed.
const localized=face(new Element('div'),'titanium');
update(localized,null);
check(localized.attributes['aria-label']==='السرعة غير متاحة','Arabic missing speed label');
document.documentElement.lang='en';
update(localized,null);
check(localized.querySelector('.deck-source').textContent==='NO SIGNAL','stale locale');
check(localized.attributes['aria-label']==='Speed unavailable','English missing speed label');
update(localized,{kmh:42,source:'gps'});
document.documentElement.lang='ar';
update(localized,{kmh:42,source:'gps'});
check(localized.attributes['aria-label']==='42 كم/س GPS','same-speed locale change');
document.documentElement.lang='en';
update(localized,{kmh:82},true);
check(localized.querySelector('.deck-source').textContent==='PREVIEW','English sample');
document.documentElement.lang='ar';
update(localized,{kmh:82},true);
check(localized.querySelector('.deck-source').textContent==='معاينة','same-sample locale change');

// Mount the real deck controller with an isolated DOM and simulate lifecycle events.
const listeners=new Map(),docListeners=new Map();
const on=(map,type,fn)=>{if(!map.has(type))map.set(type,[]);map.get(type).push(fn)};
const fire=(map,type,detail)=>{for(const fn of map.get(type)||[])fn({detail})};
function node(){
 const attrs=new Set();
 return {dataset:{},hidden:false,children:[],append(n){this.children.push(n)},get options(){return this.children},hasAttribute:k=>attrs.has(k)||(k==='data-deck'&&!!stage.dataset.deck),
 toggleAttribute(k,v){v?attrs.add(k):attrs.delete(k)},setAttribute(k,v){this[k]=String(v)}};
}
const host=new Element('div');
const stage=node();
stage.querySelector=q=>q==='.deck-face'?host.querySelector(q):null;
const speed={querySelector:()=>host};
host.toggleAttribute=()=>{};
const deckDoc={...document,hidden:false,body:{dataset:{}},createElement:node,addEventListener:(t,fn)=>on(docListeners,t,fn)};
globalThis.window={document:deckDoc,TablohSignatureDials:globalThis.TablohSignatureDials,addEventListener:(t,fn)=>on(listeners,t,fn)};
globalThis.MutationObserver=class{observe(){}};
require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../cockpit/drive-deck.js'),'utf8'),{window,MutationObserver:globalThis.MutationObserver,queueMicrotask});
window.TablohDriveDeck.mount(stage,{speed,navigation:node(),media:node(),vehicle:node(),obd:node()},'titanium',true,true);
const current=host.querySelector('.deck-digits');
fire(listeners,'tabloh-speed',{source:'gps',kmh:86});
check(current.textContent==='86','deck receives speed');
fire(listeners,'pagehide');
check(current.textContent==='—','history-cached page retains old speed');
fire(listeners,'tabloh-speed',{source:'obd',kmh:53});
check(current.textContent==='53','fresh reading after page lifecycle');
fire(listeners,'tabloh-active-vehicle');
check(current.textContent==='—','vehicle change retains old speed');
deckDoc.hidden=true;
fire(listeners,'tabloh-speed',{source:'gps',kmh:20});
check(current.textContent==='—','hidden deck accepted reading');
deckDoc.hidden=false;
fire(listeners,'tabloh-speed',{source:'gps',kmh:25});
fire(docListeners,'visibilitychange');
check(current.textContent==='25','visible change cleared fresh reading');
deckDoc.hidden=true;
fire(docListeners,'visibilitychange');
check(current.textContent==='—','visibility change retains old speed');
console.log('PASS',grids,'layouts,',readings,'input states, five isolated previews, locale and deck lifecycle regressions');
