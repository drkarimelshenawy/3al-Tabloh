'use strict';
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const C=require('../design-studio/core.js'),A=require('../design-studio/appearance-integration.js'),P=require('../cockpit/cockpit-theme-picker.js'),L=require('../cockpit/pro-layout.js');
const old=['track-sport','pit-lane','apex-gt','light-arc','road-sport','blue-hud','pro-classic','pro-digital','pro-sport','pro-minimal'],sig=['titanium','neon-pulse','crystal','egyptian-gt'];
const named=[...old,...sig,'classic','hybrid','sport-bar','legacy-digital'];
const source=p=>fs.readFileSync(require.resolve('../'+p),'utf8');
function memory(){const m=new Map;return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
function runtime(storage,canEdit){const box={module:{exports:{}},require:p=>p.includes('integration')?A:C,localStorage:storage,TablohCockpitLayout:{canEdit}};vm.runInNewContext(source('assets/appearance-runtime.js'),box);return box.module.exports}
test('all exact speedometer IDs survive every theme, legacy migration, profile and activation, without modifying RPM or AutoHome',()=>{
 const s=memory(),R=runtime(s,()=>true);
 for(const id of named){
  for(const theme of Object.keys(C.themes)){
   const p=C.normalize({surface:'drive',layout:'hybrid',theme,gauge:id,rpmFace:id});
   a.equal(p.gauge,id);a.equal(p.rpmFace,'theme');a.equal(R.gauge(p),id==='legacy-digital'?'digital':id);a.equal(C.importPreset(C.exportPreset(p)).gauge,id);
  }
  const raw=id==='legacy-digital'?'digital':id;
  a.equal(P.effective('drive',P.normalize('drive',{gauge:raw})),raw);
  a.equal(P.effective('autohome',P.normalize('autohome',{gauge:raw})),null);
  a.equal(L.normalize({layout:'hybrid',gauge:raw}).gauge,raw);
  s.setItem(A.keys.drive,JSON.stringify({gauge:raw}));a.equal(A.previewLegacy(s,'drive',C.defaults).appearance.gauge,id);
  A.saveProfile(s,{surface:'drive',layout:'hybrid',gauge:id});a.equal(A.loadProfile(s,'drive').gauge,id);
  R.set(s,'drive',true);a.equal(R.active(s,'drive').appearance.gauge,id);
 }
});
test('parked gauge edits preserve active theme, layout, saved draft and AutoHome',()=>{
 const s=memory();let parked=false;const R=runtime(s,()=>parked);
 A.saveProfile(s,{surface:'drive',theme:'titanium',layout:'hybrid',gauge:'track-sport',clock:'analog',background:'road'});R.set(s,'drive',true);
 A.saveProfile(s,{surface:'drive',theme:'crystal',layout:'digital',clock:'dual',background:'grid'});
 A.saveProfile(s,{surface:'autohome',theme:'luxury',clock:'analog'});
 a.equal(R.changeDriveGauge('neon-pulse'),false);a.equal(R.current('drive').appearance.gauge,'track-sport');parked=true;
 for(const raw of [...old,...sig,'digital','theme']){
  a.equal(R.changeDriveGauge(raw),true);const p=R.current('drive').appearance,d=A.loadProfile(s,'drive');
  a.equal(p.gauge,raw==='digital'?'legacy-digital':raw);a.equal(d.gauge,p.gauge);a.equal(p.theme,'titanium');a.equal(p.layout,'hybrid');a.equal(p.clock,'analog');a.equal(p.background,'road');a.equal(d.theme,'crystal');a.equal(d.layout,'digital');a.equal(d.background,'grid');a.equal(A.loadProfile(s,'autohome').theme,'luxury');
 }
});
class Element{
 constructor(){this.children=[];this.dataset={};this.attrs={};this.style={setProperty(){}};this.className=''}
 append(...ns){for(const n of ns){n.parent=this;this.children.push(n)}}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}
 replaceChildren(){this.children=[]}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=String(v);if(k==='data-design')this.dataset.design=String(v)}
 toggleAttribute(k,v){if(v)this.attrs[k]='';else delete this.attrs[k]}
 querySelectorAll(q){const cls=q.slice(1);return this.children.flatMap(n=>[...(String(n.className).split(' ').includes(cls)?[n]:[]),...n.querySelectorAll(q)])}
 querySelector(q){return this.querySelectorAll(q)[0]||null}
}
test('fourteen live faces switch cleanly, isolate samples, and clear old readings',()=>{
 const dial=new Element(),preview=new Element(),original=new Element(),win={},events={},de={};dial.append(original);
 const doc={documentElement:{lang:'en'},body:{dataset:{runtime:'drive'}},hidden:false,readyState:'loading',createElement:()=>new Element(),createElementNS:()=>new Element(),querySelector:()=>dial,addEventListener:(k,f)=>de[k]=f};
 Object.assign(win,{document:doc,addEventListener:(k,f)=>events[k]=f});
 for(const p of ['assets/signature-dials.js','cockpit/approved-speedometers.js'])vm.runInNewContext(source(p),win);
 const api=win.TablohApprovedSpeedometers,emit=(name,detail)=>events[name]?.({detail});
 for(const id of [...old,...sig]){
  const sample=api.mount(id,preview);a.ok(sample);sample.setSpeed(205);const isNew=sig.includes(id);
  if(isNew)a.equal(preview.querySelector('.deck-digits').textContent,'205');else a.equal(preview.children[0].dataset.overScale,'true');
  doc.body.dataset.cockpitGauge=id;de['tabloh-cockpit-theme-changed']();a.equal(dial.children.length,2);a.equal(dial.children[0],original);a.equal(dial.dataset[isNew?'signatureSpeedometer':'approvedSpeedometer'],id);
  emit('tabloh-speed',{source:'gps',kmh:53});
  if(isNew){a.equal(dial.querySelector('.deck-digits').textContent,'53');a.equal(dial.querySelector('.deck-source').textContent,'GPS');a.equal(preview.querySelector('.deck-digits').textContent,'205')}else a.equal(dial.children[1].dataset.available,'true');
  emit('tabloh-active-vehicle');
  if(isNew)a.equal(dial.querySelector('.deck-digits').textContent,'—');else a.equal(dial.children[1].dataset.available,'false');
  emit('tabloh-speed',{source:'obd',kmh:0});
  if(isNew)a.equal(dial.querySelector('.deck-digits').textContent,'0');else a.equal(dial.children[1].dataset.available,'true');
  emit('pagehide');
  if(isNew)a.equal(dial.querySelector('.deck-digits').textContent,'—');else a.equal(dial.children[1].dataset.available,'false');
  sample.destroy();a.equal(preview.children.length,0);
 }
 doc.body.dataset.cockpitGauge='classic';de['tabloh-cockpit-theme-changed']();a.equal(dial.children.length,1);a.equal(dial.dataset.signatureSpeedometer,undefined);a.equal(dial.dataset.approvedSpeedometer,undefined);
});
