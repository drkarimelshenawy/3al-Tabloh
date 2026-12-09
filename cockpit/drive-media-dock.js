/* Drive dock music shortcut. Launch apps; leave media session controls to smart-media. */
(function(root){'use strict';
const KEY='3al-tabloh:smart-media:v1';
const SELF=new Set(['com.altabloh.app','com.altabloh.app.qa']);
const PKG=/^[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+$/;
const HOLD_MS=550;
function prefs(store){
 try{const data=JSON.parse(store.getItem(KEY)||'{}');return data&&!Array.isArray(data)&&typeof data==='object'?data:{}}catch{return {}}
}
function choiceList(raw){
 const used=new Set(),rows=[];
 for(const a of Array.isArray(raw)?raw:[]){
  if(typeof a?.packageName!=='string'||a.packageName.length>180||!PKG.test(a.packageName)||SELF.has(a.packageName)||used.has(a.packageName)||typeof a.label!=='string'||!a.label.trim())continue;
  used.add(a.packageName);rows.push({packageName:a.packageName,label:a.label.trim().slice(0,100)});
 }
 return rows;
}
if(typeof module==='object'&&module.exports)module.exports={choiceList,prefs};
const doc=root.document;
if(!doc)return;
const t=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
const drive=()=>doc.body?.dataset.runtime==='drive';
const blocked=()=>!drive()||doc.hidden||doc.body.dataset.drivingSafety==='active';
const native=()=>root.TablohDriveNative?.plugin('TablohDrive');
const targetOf=x=>x?.closest?.('.auto-dock [data-auto-action="media"]');
const get=()=>{try{return prefs(root.localStorage)}catch{return {}}};
const labels=new Map([['com.spotify.music','Spotify'],['com.google.android.apps.youtube.music','YouTube Music'],['com.anghami','Anghami']]);
function saved(){
 const p=get(),id=p.defaultApp;
 return typeof id==='string'&&id.length<=180&&PKG.test(id)&&!SELF.has(id)?id:'';
}
function currentLabel(){const p=get();return saved()?(typeof p.driveDockDefaultLabel==='string'&&p.driveDockDefaultPackage===saved()?p.driveDockDefaultLabel:labels.get(saved())||saved()):t('غير محدد','Not set')}
let menu,header,title,status,list,anchor,autoOpen=false,request=0,busy=false,held,ignoreUntil=0,ignoredButton;
function dialog(){
 if(menu)return;
 menu=doc.createElement('dialog');menu.id='drive-media-dock-menu';menu.className='drive-media-dock-menu';menu.setAttribute('aria-labelledby','drive-media-dock-title');
 header=doc.createElement('header');title=doc.createElement('h2');title.id='drive-media-dock-title';
 const close=doc.createElement('button');close.type='button';close.className='drive-media-dock-close';
 close.textContent='×';close.setAttribute('aria-label',t('إغلاق','Close'));close.addEventListener('click',()=>menu.close());
 header.append(title,close);
 status=doc.createElement('p');status.setAttribute('role','status');
 list=doc.createElement('div');list.className='drive-media-dock-choices';menu.append(header,status,list);
 doc.body.append(menu);
 menu.addEventListener('click',e=>{if(e.target===menu)menu.close()});
 menu.addEventListener('close',()=>{
  if(menu.open)return;
  request++;const previous=anchor;anchor=null;
  if(previous?.isConnected&&(!doc.activeElement||doc.activeElement===doc.body||menu.contains(doc.activeElement)))previous.focus({preventScroll:true});
 });
}
function place(){
 if(!menu?.open||!anchor)return;
 const rect=anchor.getBoundingClientRect(),w=root.innerWidth,h=root.innerHeight;
 const width=Math.max(0,Math.min(286,w-16)),gap=8;
 const left=Math.max(gap,Math.min(w-width-gap,rect.right-width));
 const above=Math.floor(rect.top-gap*2),below=Math.floor(h-rect.bottom-gap*2);
 const up=above>=Math.min(156,below)||above>=below;
 const height=Math.max(0,Math.min(250,up?above:below));
 menu.style.setProperty('--dock-picker-left',left+'px');
 menu.style.setProperty('--dock-picker-width',width+'px');
 menu.style.setProperty('--dock-picker-height',height+'px');
 menu.style.setProperty('--dock-picker-top',up?'auto':Math.min(h-gap,Math.max(gap,rect.bottom+gap))+'px');
 menu.style.setProperty('--dock-picker-bottom',up?Math.max(gap,h-rect.top+gap)+'px':'auto');
}
function sayStatus(value){status.hidden=!value;status.textContent=value}
function storeChoice(app){
 try{
  root.localStorage.setItem(KEY,JSON.stringify({...get(),defaultApp:app.packageName,driveDockDefaultPackage:app.packageName,driveDockDefaultLabel:app.label}));
 }catch{return false}
 doc.dispatchEvent(new CustomEvent('tabloh-drive-media-default-changed',{detail:app}));
 return true;
}
async function launch(id,trigger){
 if(blocked()||busy||!id)return;
 const plugin=native();
 if(!plugin?.launchApp){await open(trigger,true,t('فتح المشغّل متاح على Android.','Launching players requires Android.'));return}
 busy=true;
 try{await plugin.launchApp({packageName:id})}catch{
  if(!blocked())await open(trigger,true,t('تعذّر فتح المشغّل. اختار تطبيق تاني.','Could not open the player. Choose another app.'));
 }finally{busy=false}
}
async function open(trigger,first=false,error=''){
 if(blocked()||!trigger?.isConnected)return false;
 dialog();anchor=trigger;autoOpen=first;
 title.textContent=t(first?'اختار مشغّل الموسيقى':'المشغّل الافتراضي',first?'Choose a music player':'Default music player');
 sayStatus(error||t('جارٍ تحميل المشغّلات…','Loading music players…'));list.replaceChildren();
 if(!menu.open)menu.showModal();
 place();
 const token=++request;
 try{
  const plugin=native();
  if(!plugin?.listMediaApps||!plugin?.launchApp){
   sayStatus(t('اختيار المشغّل متاح في نسخة Android.','Music-player selection is available on Android.'));return true;
  }
  const result=await plugin.listMediaApps();
  if(token!==request||!menu.open||blocked())return false;
  const items=choiceList(result?.apps),selected=saved();
  sayStatus(error||(!items.length?t('مافيش مشغّل موسيقى متاح على الجهاز.','No music player is available on this device.'):''));
  for(const app of items){
   labels.set(app.packageName,app.label);
   const b=doc.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(app.packageName===selected));
   const label=doc.createElement('span');label.dir='auto';label.textContent=app.label;
   const mark=doc.createElement('span');mark.setAttribute('aria-hidden','true');mark.textContent=app.packageName===selected?'✓':'';
   b.append(label,mark);
   b.addEventListener('click',()=>{
    if(blocked()||busy)return;
    if(!storeChoice(app)){sayStatus(t('تعذّر حفظ اختيارك. جرّب تاني.','Could not save your choice. Try again.'));return}
    const shouldOpen=autoOpen;
    menu.close();
    if(shouldOpen)void launch(app.packageName,trigger);
   });
   list.append(b);
  }
 }catch{
  if(menu.open&&token===request)sayStatus(t('تعذّر قراءة مشغّلات الجهاز.','Could not load music players.'));
 }
 return true;
}
function cancelHold(){
 if(!held)return;
 root.clearTimeout(held.timer);held=null;
}
doc.addEventListener('pointerdown',event=>{
 const trigger=targetOf(event.target);
 if(!trigger||blocked()||!event.isPrimary||event.button!==0)return;
 cancelHold();
 ignoreUntil=0;ignoredButton=null;
 const start={id:event.pointerId,x:event.clientX,y:event.clientY,trigger,timer:null};
 held=start;
 start.timer=root.setTimeout(()=>{
  if(held!==start||blocked()||!trigger.isConnected)return;
  held=null;ignoredButton=trigger;ignoreUntil=Date.now()+1300;
  void open(trigger);
 },HOLD_MS);
},true);
doc.addEventListener('pointermove',event=>{if(held&&event.pointerId===held.id&&Math.hypot(event.clientX-held.x,event.clientY-held.y)>12)cancelHold()},true);
for(const type of ['pointerup','pointercancel','dragstart'])doc.addEventListener(type,cancelHold,true);
doc.addEventListener('contextmenu',event=>{
 const trigger=targetOf(event.target);
 if(!trigger||!drive())return;
 event.preventDefault();event.stopImmediatePropagation();
 if((ignoredButton===trigger&&Date.now()<ignoreUntil)||blocked())return;
 cancelHold();ignoredButton=trigger;ignoreUntil=Date.now()+1300;void open(trigger);
},true);
doc.addEventListener('keydown',event=>{
 const trigger=targetOf(event.target);
 if(!trigger||blocked()||!(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10'))return;
 event.preventDefault();event.stopImmediatePropagation();void open(trigger);
},true);
doc.addEventListener('click',event=>{
 const trigger=targetOf(event.target);
 if(!trigger||!drive())return;
 event.preventDefault();event.stopImmediatePropagation();
 if(blocked()||menu?.open||(event.detail>0&&ignoredButton===trigger&&Date.now()<ignoreUntil))return;
 const id=saved();if(id)void launch(id,trigger);else void open(trigger,true);
},true);
root.addEventListener('resize',place);
root.addEventListener('blur',cancelHold);
root.addEventListener('pagehide',cancelHold);
doc.addEventListener('visibilitychange',()=>{if(doc.hidden)cancelHold()});
doc.addEventListener('tabloh-cockpit-ready',()=>{
 if(!root.MutationObserver||!doc.body)return;
 new root.MutationObserver(()=>{if(blocked()){cancelHold();if(menu?.open)menu.close()}})
  .observe(doc.body,{attributes:true,attributeFilter:['data-runtime','data-driving-safety']});
},{once:true});
root.TablohDriveMediaDock={open:trigger=>open(trigger),currentLabel};
})(typeof globalThis!=='undefined'?globalThis:this);