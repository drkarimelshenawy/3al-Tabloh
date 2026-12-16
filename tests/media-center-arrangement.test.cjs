'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const M=require('../cockpit/media-center.js');
test('media source states are localized without inventing a source',()=>{
 a.equal(M.sourceStateLabel('playing'),'يعمل');a.equal(M.sourceStateLabel('buffering','en'),'Buffering');a.equal(M.sourceStateLabel('unknown','en'),'Unavailable');
 a.equal(M.build().sources.find(s=>s.id==='fm').state,'unsupported');a.equal(M.build({local:{src:true,kind:'radio',name:'Test'}}).nowPlaying.title,'Test');
});
test('render groups playback before files and queue, retains source disclosure on refresh',()=>{
 class N{constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.open=false}append(...children){this.children.push(...children)}replaceChildren(...children){this.children=children}setAttribute(k,v){this.attrs[k]=v}addEventListener(){}querySelectorAll(){return this.children.filter(n=>n.tagName==='details'&&n.open&&n.dataset.mediaSection)}}
 const host=new N('div'),listeners={},events={};
 const doc={documentElement:{lang:'ar'},body:{dataset:{}},getElementById:id=>id==='media-center'?host:null,createElement:tag=>new N(tag),addEventListener:(k,f)=>listeners[k]=f};
 const root={document:doc,addEventListener:(k,f)=>events[k]=f,TablohNativeLocal:{available:()=>true,read:()=>({loaded:true,playing:true,title:'Test song',canNext:true,queue:[{title:'Test song',current:true}]}),readOutputs:()=>({available:true,devices:['speaker'],localPlaybackRoute:['speaker']})}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../cockpit/media-center.js'),'utf8'),root);listeners.DOMContentLoaded();
 const order=()=>host.children.map(x=>x.dataset.mediaSection).join(',');a.equal(order(),'now,files,queue,sources,outputs');
 const walk=n=>[n,...n.children.flatMap(walk)];const all=walk(host);a.equal(all.find(n=>n.dataset.mediaTransport==='play').textContent,'إيقاف مؤقت');a.equal(all.find(n=>n.attrs['aria-current']==='true').textContent,'Test song');
 host.children[3].open=true;events['tabloh-native-local-media']();a.equal(order(),'now,files,queue,sources,outputs');a.equal(host.children[3].open,true);a.equal(host.children[4].open,false);
});
test('new cockpit resource versions are explicitly in the offline cache manifest',()=>{
 const html=fs.readFileSync(require.resolve('../cockpit/index.html'),'utf8'),sw=fs.readFileSync(require.resolve('../sw.js'),'utf8');
 for(const path of ['pro-layout.js','pro-autohome-layout.js','cockpit-menu-theme.css','drive-settings-deck.js','media-center.js']){const version=html.match(new RegExp(path.replace('.','\\.')+'\\?v=\\d+'))?.[0];a.ok(version);a.ok(sw.includes('./cockpit/'+version),version)}
});
