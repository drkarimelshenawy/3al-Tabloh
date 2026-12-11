'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const script=fs.readFileSync(require('node:path').join(__dirname,'../cockpit/smart-media.js'),'utf8');
class Element{
 constructor(){this.children=[];this.dataset={};this.attrs={};this.listeners={};this.style={setProperty(){}};this.bySelector={};this.classList={add:n=>{this.className=n}};this.hidden=false;this.textContent=''}
 setAttribute(k,v){this.attrs[k]=String(v)}
 getAttribute(k){return this.attrs[k]??null}
 removeAttribute(k){delete this.attrs[k]}
 append(...children){for(const child of children)this.insertBefore(child,null)}
 insertBefore(child,before){if(child.parentNode)child.parentNode.children.splice(child.parentNode.children.indexOf(child),1);const i=before?this.children.indexOf(before):-1;this.children.splice(i<0?this.children.length:i,0,child);child.parentNode=this}
 before(e){this.parentNode.insertBefore(e,this)}
 replaceChildren(...children){for(const child of this.children)child.parentNode=null;this.children=[];this.append(...children)}
 querySelector(s){return this.bySelector[s]??null}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
 fire(k,detail={}){for(const fn of this.listeners[k]||[])fn({preventDefault(){},stopImmediatePropagation(){},...detail});}
 showModal(){this.open=true}
 close(){this.open=false;this.fire('close')}
 getBoundingClientRect(){return {top:20,left:12,right:220}}
}
const drain=()=>new Promise(resolve=>setImmediate(resolve));
const item={id:'session-1',packageName:'com.honor.music',label:'HONOR Music',artist:'الفنان',title:'مسار طويل للاختبار',playing:true,canPause:true,canPlay:true,canNext:false,canPrevious:true,duration:121000,position:19000};
function mount({drive=true,local=false,prefs={}}={}){
 const nodes=Object.fromEntries(['media','main','play','pick','seek','player','title','detail','metadata','volume','previous','next','body','art','mediaLocalFile'].map(k=>[k,new Element()]));
 const n=nodes,launch=[],storage=new Map(),KEY='3al-tabloh:smart-media:v1';
 storage.set(KEY,JSON.stringify(prefs));n.body.dataset.runtime=drive?'drive':'autohome';
 n.media.bySelector={'[data-auto-action="play"]':n.play,'.precision-media-source':n.pick,'.precision-seek':n.seek,'.precision-media-previous':n.previous,'.precision-media-next':n.next,'.portrait-media-volume':n.volume,'.media-art':n.art};
 n.media.append(n.metadata,n.volume,n.art);n.metadata.append(n.title,n.detail);
 n.player.paused=true;n.player.duration=80;if(local){n.player.setAttribute('src','local-fixture');n.mediaLocalFile.files=[{name:'local.wav'}]}
 const doc=new Element();
 Object.assign(doc,{body:n.body,hidden:false,documentElement:{lang:'en'},createElement:()=>new Element(),querySelector:s=>s==='.auto-media'?n.media:n.main,getElementById:k=>({mediaPlayer:n.player,autoTrack:n.title,autoPlayback:n.detail,mediaLocalFile:n.mediaLocalFile})[k]});
 const native={mediaSessions:async()=>({access:true,sessions:[item]}),controlMedia:async()=>{},listMediaApps:async()=>({apps:[item]}),launchApp:async x=>launch.push(x)};
 const sandbox={document:doc,setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},queueMicrotask,requestAnimationFrame:f=>f(),addEventListener(){},innerWidth:820,innerHeight:480,
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  Capacitor:{isNativePlatform:()=>true},TablohDriveNative:{plugin:()=>native},
  TablohIntegrationLive:{available:()=>true,snapshot:async()=>({access:true,sessions:[item]}),artwork:async()=>({dataUrl:'data:image/jpeg;base64,abc'})}};
 vm.createContext(sandbox);vm.runInContext(script,sandbox);doc.fire('DOMContentLoaded');
 return {n,doc,launch,storage,KEY,dialog:()=>n.body.children.find(x=>x.className?.includes('smart-media-dialog'))};
}
const find=(node,search)=>node?.children.filter(n=>typeof n==='object').find(x=>search.test(x.textContent||''))||node?.children.map(n=>find(n,search)).find(Boolean);
test('Drive renders confirmed external state, artwork, and unavailable actions without fabricating support',async()=>{
 const {n}=mount();await drain();
 assert.equal(n.title.textContent,item.title);assert.equal(n.media.dataset.playbackState,'playing');
 assert.equal(n.metadata.children.find(e=>e.className==='drive-media-state').textContent,'Playing');
 assert.equal(n.art.children[0].src,'data:image/jpeg;base64,abc');
 assert.equal(n.previous.disabled,false);assert.equal(n.next.disabled,true);
 assert.match(n.next.getAttribute('aria-description'),/does not support/);
 assert.equal(n.play.getAttribute('aria-label'),'Pause');
});
test('Drive uses the real saved launch path and one volume control group',async()=>{
 const {n,dialog,launch}=mount({prefs:{defaultApp:'com.honor.music'}});await drain();
 n.pick.fire('click');await drain();const d=dialog();
 const open=find(d,/^Open default player/);
 assert.ok(open&&!open.disabled);assert.equal(n.volume.parentNode,d);
 assert.equal(d.children.find(x=>x.className==='drive-media-sheet').children[0].textContent,item.title);
 await open.onclick();assert.equal(launch.length,1);assert.equal(launch[0].packageName,'com.honor.music');
 assert.equal(n.volume.parentNode,n.media);assert.equal(d.open,false);
});
test('Local mute is real, persists and does not alter the saved default app or volume',async()=>{
 const {n,dialog,storage,KEY}=mount({local:true,prefs:{mode:'local',defaultApp:'com.honor.music',driveLocalMuted:true}});await drain();n.player.volume=.63;
 assert.equal(n.player.muted,true);n.pick.fire('click');await drain();
 const unmute=find(dialog(),/^Unmute local audio$/);assert.ok(unmute);unmute.onclick();
 assert.equal(n.player.muted,false);assert.equal(n.player.volume,.63);
 assert.equal(JSON.parse(storage.get(KEY)).defaultApp,'com.honor.music');
 assert.equal(JSON.parse(storage.get(KEY)).driveLocalMuted,false);
});
test('AutoHome keeps its own presentation and does not get the Drive-specific controls',async()=>{
 const {n,dialog}=mount({drive:false,prefs:{defaultApp:'com.honor.music'}});await drain();
 assert.notEqual(n.media.className,'drive-media-card');assert.equal(n.media.dataset.playbackState,undefined);
 n.pick.fire('click');await drain();assert.equal(find(dialog(),/^Open default player/),undefined);
 assert.equal(n.volume.parentNode,n.media);
});
