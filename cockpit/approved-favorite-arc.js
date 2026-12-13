/* Optional AutoHome favorites presentation, sharing the real launcher actions and order. */
(function(root){
'use strict';
const doc=root.document,key='3al-tabloh:autohome:favorite-arc:v1';
const svgNS='http://www.w3.org/2000/svg';
const read=()=>{try{return root.localStorage.getItem(key)==='on'}catch{return false}};
let mountObserver;
function mount(){
 const box=doc.getElementById('autoFavorites'),source=box?.querySelector('.precision-favorite-list'),settings=doc.querySelector('#driveLauncherPanel .config-inside');
 if(doc.body?.dataset.runtime!=='autohome'||!source||!settings||box.dataset.favoriteArcReady)return;
 mountObserver?.disconnect();box.dataset.favoriteArcReady='true';
 const en=doc.documentElement.lang==='en',t=(ar,eng)=>en?eng:ar;
 const create=(tag,cls)=>{const el=doc.createElement(tag);if(cls)el.className=cls;return el};
 const makeSvg=(tag,cls)=>{const el=doc.createElementNS(svgNS,tag);if(cls)el.setAttribute('class',cls);return el};
 const toggle=create('button','favorite-arc-toggle');toggle.type='button';
 settings.append(toggle);
 const stage=create('div','favorite-arc'),surface=makeSvg('svg','favorite-arc-art');
 surface.setAttribute('aria-hidden','true');surface.setAttribute('preserveAspectRatio','none');
 const line=makeSvg('path','favorite-arc-line'),ticks=makeSvg('path','favorite-arc-ticks');
 surface.append(line,ticks);
 const buttons=create('div','favorite-arc-buttons');
 const position=create('span','favorite-arc-position');position.setAttribute('aria-live','polite');
 stage.setAttribute('role','group');stage.setAttribute('aria-label',t('المفضلة على قوس العداد','Favorites on the gauge arc'));
 stage.append(surface,buttons,position);box.append(stage);
 let enabled=read(),items=[],selected=0,geometry=null,drag=null,suppressUntil=0;
 const allowed=()=>doc.body.dataset.drivingSafety!=='active';
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function setEnabled(value){
  enabled=value;toggle.setAttribute('aria-pressed',String(value));
  toggle.textContent=value?t('قوس العداد: مفعّل','Gauge arc: On'):t('قوس العداد: متوقف','Gauge arc: Off');
  box.classList.toggle('favorite-arc-enabled',value);
  stage.hidden=!value;
  rebuild();
 }
 toggle.onclick=()=>{if(!allowed())return;setEnabled(!enabled);try{root.localStorage.setItem(key,enabled?'on':'off')}catch{}};
 root.addEventListener('storage',e=>{if(e.key===key)setEnabled(read())});
 function layout(shift=0,announce=false){
  if(!enabled||!items.length)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  if(w<10||h<10)return;
  const portrait=root.matchMedia('(orientation: portrait)').matches,rtl=root.getComputedStyle(stage).direction==='rtl';
  const want=portrait?3:5,target=44,available=Math.max(1,Math.floor(w/target));
  const count=Math.min(want,available,items.length);
  const stride=Math.max(target,Math.min(116,w/Math.max(1,count)));
  const left=clamp(selected-Math.floor(count/2),0,items.length-count),center=left+(count-1)/2;
  const wrap=count%2===1&&items.length>=count&&count>1,half=(count-1)/2;
  const x0=w/2,crest=Math.min(12,Math.max(1,Math.floor((h-44)*.28))),rise=Math.min(18,Math.max(0,h-crest-45));
  geometry={dir:rtl?-1:1,stride};
  surface.setAttribute('viewBox','0 0 '+w+' '+h);
  line.setAttribute('d','M1 '+(crest+rise+15)+'Q'+x0+' '+(crest-rise+15)+' '+(w-1)+' '+(crest+rise+15));
  const marks=Array.from({length:21},(_,i)=>{const x=4+(w-8)*i/20,u=(x-x0)/x0,y=Math.round(crest+rise*u*u)+8;return 'M'+x.toFixed(1)+' '+y+'v3'}).join('');
  ticks.setAttribute('d',marks);
  items.forEach(({b},i)=>{
   const distance=wrap?((i-selected+items.length+Math.floor(items.length/2))%items.length)-Math.floor(items.length/2):i-center;
   const at=distance+shift,focusDistance=wrap?at:i-selected+shift,ratio=Math.min(1,Math.abs(focusDistance)/Math.max(1,half));
   b.style.setProperty('--ax',(x0+geometry.dir*at*stride).toFixed(2)+'px');
   b.style.setProperty('--ay',(crest+rise*ratio*ratio).toFixed(2)+'px');
   b.hidden=wrap?Math.abs(distance)>half:i<left||i>=left+count;
   b.classList.toggle('arc-selected',i===selected);
  });
  if(announce){
   const n=new Intl.NumberFormat(en?'en':'ar-EG');
   position.textContent=n.format(selected+1)+' / '+n.format(items.length);
  }
 }
 function rebuild(){
  if(!enabled){buttons.replaceChildren();return}
  const selectedLabel=items[selected]?.label,oldFocus=buttons.contains(doc.activeElement);
  items=[...source.querySelectorAll(':scope > button')].map(original=>{
   const b=create('button','favorite-arc-app');b.type='button';
   const parts=[...original.children].map(el=>el.cloneNode(true));
   for(const el of parts){if(el.matches('[id]'))el.removeAttribute('id');for(const child of el.querySelectorAll('[id]'))child.removeAttribute('id')}
   const label=original.title||original.textContent.trim();
   b.title=label;b.setAttribute('aria-label',label);
   b.append(...parts);b.onclick=()=>{
    if(!allowed()||root.performance.now()<suppressUntil)return;
    selected=items.findIndex(x=>x.b===b);layout(0,true);
    if(original.isConnected)original.click();
   };
   return {b,label};
  });
  const prior=items.findIndex(x=>x.label===selectedLabel);
  selected=prior>=0?prior:clamp(selected,0,Math.max(0,items.length-1));
  buttons.replaceChildren(...items.map(x=>x.b));layout(0,true);
  if(oldFocus&&enabled)items[selected]?.b.focus({preventScroll:true});
 }
 function step(next,focus=false){
  if(!allowed()||!items.length)return;
  selected=(next%items.length+items.length)%items.length;layout(0,true);
  if(focus)items[selected].b.focus({preventScroll:true});
 }
 stage.addEventListener('keydown',e=>{
  const dir=geometry?.dir||1;
  const next={ArrowLeft:selected-dir,ArrowRight:selected+dir,Home:0,End:items.length-1}[e.key];
  if(next===undefined)return;
  e.preventDefault();step(next,true);
 });
 stage.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||!allowed()||items.length<2||!geometry)return;
  drag={id:e.pointerId,x:e.clientX,offset:0,moving:false};
 });
 stage.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x;
  if(!drag.moving&&Math.abs(dx)<8)return;
  if(!drag.moving){drag.moving=true;stage.classList.add('arc-dragging');try{stage.setPointerCapture(e.pointerId)}catch{}}
  drag.offset=dx*geometry.dir/geometry.stride;layout(clamp(drag.offset,-.62,.62));
 });
 function release(e){
  if(drag?.id!==e.pointerId)return;
  const moved=drag.moving,offset=drag.offset;
  drag=null;stage.classList.remove('arc-dragging');
  if(!moved)return;
  suppressUntil=root.performance.now()+350;
  const direction=Math.sign(offset),delta=Math.abs(offset)>.25?direction*Math.max(1,Math.round(Math.abs(offset))):0;
  step(selected-(e.type==='pointerup'?delta:0));
  layout(0);
 }
 stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);stage.addEventListener('lostpointercapture',release);
 stage.addEventListener('pointerleave',e=>{if(drag?.id===e.pointerId&&!drag.moving)drag=null});
 if(typeof root.ResizeObserver==='function')new root.ResizeObserver(()=>layout()).observe(stage);
 root.addEventListener('resize',()=>layout(),{passive:true});
 new root.MutationObserver(rebuild).observe(source,{childList:true,subtree:true});
 setEnabled(enabled);
}
if(!doc)return;
function possible(){
 if(doc.body?.dataset.runtime!=='autohome')return;
 mount();
 if(!doc.getElementById('autoFavorites')?.dataset.favoriteArcReady&&!mountObserver){
  mountObserver=new root.MutationObserver(mount);mountObserver.observe(doc.body,{childList:true,subtree:true});
 }
}
doc.addEventListener('tabloh-cockpit-ready',possible);
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',possible,{once:true});else possible();
})(globalThis);
