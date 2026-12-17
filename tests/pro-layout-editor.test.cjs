'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=globalThis.__layoutEditorFixture || fs.readFileSync(path.resolve(__dirname,'../cockpit/pro-layout-editor.js'),'utf8');
const plain=x=>JSON.parse(JSON.stringify(x));

function fixture(){
 const doc=new EventTarget();
 class Node extends EventTarget {
  constructor(tag){super();this.tagName=tag;this.dataset={};this.nodes=[];this.attributes={};this.isConnected=true;this.className=''}
  append(...nodes){for(const node of nodes){node.parentElement=this;this.nodes.push(node)}}
  prepend(...nodes){for(const node of nodes)node.parentElement=this;this.nodes.unshift(...nodes)}
  replaceChildren(...nodes){this.nodes=[];this.append(...nodes)}
  get lastElementChild(){return this.nodes.at(-1)}
  querySelectorAll(s){
   const matching=n=>s==='[data-pro-layout-focus]'?!!n.dataset.proLayoutFocus:
    s.startsWith('[data-pro-layout-focus="')?n.dataset.proLayoutFocus===s.split('"')[1]:
    s.startsWith('.')?n.className.split(' ').includes(s.slice(1)):false;
   return this.nodes.flatMap(n=>[...(matching(n)?[n]:[]),...n.querySelectorAll(s)]);
  }
  querySelector(s){return this.querySelectorAll(s.replace(':scope > ',''))[0]}
  setAttribute(key,val){this.attributes[key]=String(val)}
  focus(){doc.activeElement=this}
  getClientRects(){return [1]}
  showModal(){this.open=true}
  close(){this.open=false;this.dispatchEvent(new Event('close'))}
 }
 doc.documentElement={lang:'en'};doc.body=new Node('body');doc.body.dataset.runtime='drive';
 doc.createElement=tag=>new Node(tag);
 doc.hidden=false;
 const root=new EventTarget();let stationary=true,commitSucceeds=true;
 const writes=[], frameWrites=[];let timeout;
 const base={layout:'navigation',cards:{media:true,obd:false,trip:true},order:['trip','media','obd'],side:'start',gauge:null,sizes:{media:'medium',obd:'medium',trip:'medium'},slots:{media:'auto',obd:'auto',trip:'auto'}};
 const draft=()=>plain(base);
 Object.assign(root,{document:doc,matchMedia:()=>({matches:false}),setInterval:()=>5,clearInterval(){},setTimeout:fn=>{timeout=fn;return 9},clearTimeout(){timeout=null},
  TablohCockpitLayout:{canEdit:()=>stationary,getState:draft,preset:layout=>({...draft(),layout}),
   updateOrientations:(frames,active,gaugeEdited)=>{if(!stationary||!commitSucceeds)return false;frameWrites.push(plain(frames));writes.push(plain({...frames[active],gaugeEdited}));return true}},
  TablohCockpitAppearance:{driveGaugeOptions:()=>[['track-sport','مضمار','Track Sport']],
   previewDriveGauge(value,n){n.dataset.mockGauge=value||'existing';return {destroy(){}}}}});
 vm.runInNewContext(source,root);
 const settings=new Node('section'),entry=new Node('button');
 doc.body.append(settings);settings.append(entry);
 entry.onclick=()=>root.TablohProLayoutEditor.open(entry);
 return {root,doc,entry,writes,frameWrites,expireFeedback:()=>timeout?.(),get dialog(){return doc.body.querySelector('.pro-layout-editor')},
  setStationary:x=>{stationary=x},rejectCommit:()=>{commitSucceeds=false}};
}
test('settings entry opens an independent dialog; cancelled draft changes never write',()=>{
 const h=fixture();assert.equal(h.entry.onclick(),true);
 const dialog=h.dialog, pattern=dialog.querySelector('[data-pro-layout-focus="pattern"]');
 pattern.value='digital';pattern.onchange();
 assert.equal(dialog.querySelector('.pro-layout-preview').dataset.layout,'digital');
 assert.equal(h.writes.length,0);
 dialog.close();assert.equal(h.doc.activeElement,h.entry);h.entry.onclick();
 assert.equal(h.dialog.querySelector('.pro-layout-preview').dataset.layout,'navigation');
});
test('preview and commit reorder, visibility, supported geometry and gauge together',()=>{
 const h=fixture();h.entry.onclick();const d=h.dialog;
 const point=k=>d.querySelector('[data-pro-layout-focus="'+k+'"]');
 point('media-up').onclick();assert.equal(point('media-up').disabled,true);
 const size=point('media-size');size.value='wide';size.onchange();
 const slot=point('media-slot');slot.value='end';slot.onchange();
 const gauge=point('gauge');gauge.value='track-sport';gauge.onchange();
 const trip=point('trip-toggle');trip.checked=false;trip.onchange();
 const p=d.querySelector('.pro-layout-preview');
 assert.deepEqual(p.querySelectorAll('.pro-layout-tile').map(n=>n.className.replace('pro-layout-tile pro-layout-tile-','')),['map','speed','guide','media']);
 assert.equal(p.querySelector('.pro-layout-gauge-sample').dataset.mockGauge,'track-sport');
 assert.equal(h.writes.length,0);
 d.querySelector('.pro-layout-save').onclick();
 assert.equal(d.open,false);
 assert.deepEqual(h.writes[0].order,['media','trip','maintenance','prayer','weather']);
 assert.equal(h.writes[0].sizes.media,'wide');assert.equal(h.writes[0].slots.media,'end');
 assert.equal(h.writes[0].cards.trip,false);assert.equal(h.writes[0].gauge,'track-sport');
});
test('unknown/moving fails closed and stops an open draft on the speed event',()=>{
 const h=fixture();h.setStationary(false);assert.equal(h.entry.onclick(),false);assert.equal(h.dialog,undefined);
 h.setStationary(true);assert.equal(h.entry.onclick(),true);
 h.setStationary(false);h.root.dispatchEvent(new Event('tabloh-speed-reading'));
 assert.equal(h.dialog.open,false);assert.equal(h.writes.length,0);
});
test('failed commit keeps draft open and does not claim it was saved',()=>{
 const h=fixture();h.entry.onclick();h.rejectCommit();h.dialog.querySelector('.pro-layout-save').onclick();
 assert.equal(h.dialog.open,true);assert.match(h.dialog.querySelector('.pro-layout-status').textContent,/not saved/);
 assert.equal(h.writes.length,0);
});

test('one save preserves independent portrait and landscape drafts',()=>{
 const h=fixture();h.entry.onclick();const d=h.dialog;
 const setSize=value=>{const size=d.querySelector('[data-pro-layout-focus="media-size"]');size.value=value;size.onchange()};
 setSize('wide');
 d.querySelector('.pro-layout-orientation').nodes.find(b=>b.value==='portrait').onclick();
 setSize('compact');
 assert.equal(h.frameWrites.length,0);
 d.querySelector('.pro-layout-save').onclick();
 assert.equal(h.frameWrites.length,1);
 assert.equal(h.frameWrites[0].landscape.sizes.media,'wide');
 assert.equal(h.frameWrites[0].portrait.sizes.media,'compact');
});

test('save confirmation stays outside the header and dismisses itself',()=>{
 const h=fixture();h.entry.onclick();h.dialog.querySelector('.pro-layout-save').onclick();
 const note=h.doc.body.querySelector('.pro-layout-feedback');
 assert.equal(note.parentElement,h.doc.body);
 assert.equal(note.attributes.role,'status');
 assert.equal(note.textContent,'Drive layout saved.');
 assert.equal(h.entry.parentElement.querySelector('.pro-layout-feedback'),undefined);
 h.expireFeedback();assert.equal(note.textContent,'');
});
