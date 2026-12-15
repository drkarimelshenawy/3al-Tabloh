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
check(designs.length===4,'expected four designs');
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
console.log('PASS',grids,'layouts,',readings,'input states and four isolated previews');
