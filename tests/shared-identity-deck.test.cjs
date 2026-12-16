'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {resolveDeckChoice,extraNames}=require('../cockpit/drive-deck.js');
test('extra cards are available only when parked and guidance always takes priority',()=>{
 const available=['navigation','media','obd'],extraAvailable=Object.keys(extraNames);
 for(const id of extraAvailable){a.equal(resolveDeckChoice(id,{parked:true,available,extraAvailable}),id);a.equal(resolveDeckChoice(id,{parked:false,available,extraAvailable}),'navigation');a.equal(resolveDeckChoice(id,{parked:true,available,extraAvailable,locked:true}),'navigation');a.equal(resolveDeckChoice(id,{parked:true,available,extraAvailable,safety:true}),'navigation')}
 a.equal(resolveDeckChoice('media',{available}),'media');a.equal(resolveDeckChoice('trip',{available}),'navigation');a.equal(resolveDeckChoice('__proto__',{available}),'navigation');
});
test('deck mounts only the selected extra card, cleans up on switching and restores the map during guidance',()=>{
 class N{constructor(tag){this.tag=tag;this.dataset={};this.attrs=new Set();this.children=[];this.hidden=false;this.value='';this.events={}}append(...xs){this.children.push(...xs);for(const x of xs)x.parent=this}remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)}hasAttribute(k){return k==='data-deck'?!!this.dataset.deck:this.attrs.has(k)}toggleAttribute(k,on){if(on)this.attrs.add(k);else this.attrs.delete(k)}removeAttribute(k){if(k==='data-deck')delete this.dataset.deck;this.attrs.delete(k)}setAttribute(k,v){this.attrs.add(k)}querySelector(){return null}querySelectorAll(){return this.children.filter(x=>x.attrs.has('data-deck-off')||x.attrs.has('data-deck-dial'))}get options(){return this.children}addEventListener(k,f){this.events[k]=f}}
 const doc=new N('doc'),stage=new N('stage');doc.body=new N('body');doc.documentElement={lang:'en'};doc.createElement=t=>new N(t);
 let canPark=true,stops=0,mounts=[];const events={};const root={document:doc,TablohSignatureDials:{designs:['titanium'],face(){},update(){}},TablohCockpitLayout:{canEdit:()=>canPark},TablohAutoHomeCards:{},addEventListener:(k,f)=>events[k]=f};
 for(const id of Object.keys(extraNames))root.TablohAutoHomeCards[id]=(card,opts)=>{mounts.push([id,opts]);return ()=>stops++};
 const ctx={window:root,MutationObserver:class{observe(){}},queueMicrotask:fn=>fn()};vm.runInNewContext(fs.readFileSync(require.resolve('../cockpit/drive-deck.js'),'utf8'),ctx);
 const navigation=new N('nav'),media=new N('media'),obd=new N('obd'),speed=new N('speed');stage.append(navigation,media,obd,speed);const nodes={navigation,media,obd,speed};root.TablohDriveDeck.mount(stage,nodes,'titanium',true,false);
 const rail=stage.children.find(n=>n.className==='deck-switch'),more=rail.children.at(-1);a.equal(more.options.length,4);a.equal(stage.dataset.deck,'navigation');
 more.value='weather';more.onchange();a.equal(stage.dataset.deck,'weather');a.equal(mounts.length,1);a.equal(mounts[0][1].passive,true);a.ok(navigation.hasAttribute('data-deck-off'));
 root.TablohDriveDeck.mount(stage,nodes,'titanium',true,false);a.equal(mounts.length,1);a.equal(stops,0);
 more.value='prayer';more.onchange();a.equal(stops,1);a.equal(mounts[1][1].locationOnly,true);
 events['tabloh-drive-navigation-summary']({detail:{guiding:true}});a.equal(stage.dataset.deck,'navigation');a.equal(stops,2);a.equal(navigation.hasAttribute('data-deck-off'),false);a.equal(more.disabled,true);
 events['tabloh-drive-navigation-summary']({detail:{guiding:false}});more.value='maintenance';more.onchange();a.equal(stage.dataset.deck,'maintenance');canPark=false;doc.events['tabloh-pro-layout-editability']();a.equal(stage.dataset.deck,'navigation');a.equal(stops,3);a.equal(more.disabled,true);
 root.TablohDriveDeck.mount(stage,nodes,'titanium',false,false);a.equal(stage.hasAttribute('data-deck'),false);a.equal(stage.children.includes(rail),false);
});
test('portrait map has a top-first shared composition and avoids overlap during guidance; updated resource URLs are cached',()=>{
 const css=fs.readFileSync(require.resolve('../cockpit/drive-deck.css'),'utf8'),shared=css.slice(css.indexOf('/* All five identities:'));a.match(shared,/\[data-p7-theme\] #cockpit \.auto-stage\[data-deck=navigation\]/);a.match(shared,/grid-template-areas:"companion" "companion" "cluster" "cluster" "switch"/);a.match(shared,/grid-row-end:3!important/);a.match(shared,/minmax\(110px,1fr\)/);
 const html=fs.readFileSync(require.resolve('../cockpit/index.html'),'utf8'),sw=fs.readFileSync(require.resolve('../sw.js'),'utf8');for(const path of ['drive-deck.js','drive-deck.css','pro-autohome-layout.js','cockpit-menu-theme.css']){const v=html.match(new RegExp(path.replace('.','\\.')+'\\?v=\\d+'))?.[0];a.ok(v);a.ok(sw.includes('./cockpit/'+v),v)}
});
