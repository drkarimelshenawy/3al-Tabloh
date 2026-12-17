/* Shared direct-manipulation board. Surface adapters own real cards and storage. */
(function(root){
'use strict';
const SIZE=12;
const edges=['nw','ne','sw','se','n','e','s','w'];
const copy=frame=>({cells:frame.cells.slice(),hidden:frame.hidden.slice(),tones:{...frame.tones},variants:{...frame.variants}});
const rect=area=>typeof area==='string'?area.split('/').map(Number):[];
function candidate(area,grip,dx,dy){
 const [r,c,b,e]=rect(area);
 if(![r,c,b,e,dx,dy].every(Number.isInteger))return null;
 let next;
 if(grip==='move')next=[r+dy,c+dx,b+dy,e+dx];
 else if(edges.includes(grip))next=[r+(grip.includes('n')?dy:0),c+(grip.includes('w')?dx:0),b+(grip.includes('s')?dy:0),e+(grip.includes('e')?dx:0)];
 if(!next||next[0]<1||next[1]<1||next[2]>SIZE+1||next[3]>SIZE+1||next[2]-next[0]<2||next[3]-next[1]<2)return null;
 return next.join('/');
}
function place(frame,index,grip,dx,dy,valid){
 const area=candidate(frame.cells[index],grip,dx,dy);if(!area)return null;
 const next=copy(frame);next.cells[index]=area;
 return valid(next)?next:null;
}
function drop(frame,slots,index,grip,dx,dy,target,protectedCards,valid){
 if(grip==='move'&&target>=0&&target<slots.length&&target!==index){
  const ids=[slots[index],slots[target]];
  if(ids.some(id=>!id||protectedCards.includes(id)||frame.hidden.includes(id)))return null;
  const next=copy(frame);
  [next.cells[index],next.cells[target]]=[next.cells[target],next.cells[index]];
  return valid(next)?next:null;
 }
 return place(frame,index,grip,dx,dy,valid);
}
function show(frame,slots,id,valid){
 const index=slots.indexOf(id);if(index<0||!frame.hidden.includes(id))return null;
 const next=copy(frame);next.hidden=next.hidden.filter(x=>x!==id);if(valid(next))return next;
 const [r,c,b,e]=rect(next.cells[index]);
 for(let size=0;size<Math.max(b-r,e-c);size++){
  const h=Math.max(2,b-r-size),w=Math.max(2,e-c-size);
  for(let y=1;y+h<=SIZE+1;y++)for(let x=1;x+w<=SIZE+1;x++){
   next.cells[index]=[y,x,y+h,x+w].join('/');
   if(valid(next))return next;
  }
 }
 return null;
}
if(typeof module==='object'&&module.exports)module.exports={candidate,place,show,drop};
const d=root.document;if(!d)return;
const t=(a,b)=>d.documentElement.lang?.startsWith('ar')?a:b;
const make=(tag,cls,label)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(label)n.textContent=label;return n;};
const button=(label,handler)=>{const b=make('button','',label);b.type='button';b.onclick=handler;return b;};
const title=id=>{const card=root.TablohThemeDefinitions?.cards[id];return card?t(card.ar,card.en):id;};
const adapters=new Map(),resizeTargets=new Set();let session,densityResize,densityMount,densityPending=false;
function density(node){
 const box=node.getBoundingClientRect();
 if(box.width<=0||box.height<=0)return;
 // Classify the rendered card, not the phone: a wide screen can hold narrow cards.
 const value=box.width<175||box.height<105?'tiny':box.width<270||box.height<170?'compact':'roomy';
 if(node.dataset.themeBoardDensity!==value)node.dataset.themeBoardDensity=value;
}
function refreshDensity(){
 densityPending=false;
 const mode=d.body.dataset.runtime,appearance=root.TablohAppearanceRuntime?.current(mode)?.appearance;
 const layout=root.TablohThemeDefinitions?.themes[appearance?.theme]?.surfaces[mode];
 const api=adapters.get(mode),wanted=new Map();
 if(layout&&api&&(mode==='drive'?root.TablohCockpitLayout?.getState?.()?.layout===layout.layout:appearance.layout===layout.layout)){
  for(const card of layout.cards){const node=api.node(card.id);if(node)wanted.set(node,card.id);}
 }
 for(const node of resizeTargets)if(!wanted.has(node)){
  resizeTargets.delete(node);densityResize?.unobserve(node);
  delete node.dataset.themeBoardKind;delete node.dataset.themeBoardDensity;
 }
 for(const [node,id] of wanted){
  if(!resizeTargets.has(node)){resizeTargets.add(node);densityResize?.observe(node);}
  if(node.dataset.themeBoardKind!==id)node.dataset.themeBoardKind=id;
  density(node);
 }
}
function scheduleDensity(){if(densityPending)return;densityPending=true;root.requestAnimationFrame(refreshDensity);}
function register(surface,api){
 if(!['autohome','drive'].includes(surface))return;
 adapters.set(surface,api);
 if(!densityResize&&root.ResizeObserver)densityResize=new root.ResizeObserver(entries=>{
  for(const e of entries)if(resizeTargets.has(e.target))density(e.target);
 });
 if(!densityMount&&root.MutationObserver)densityMount=new root.MutationObserver(records=>{if(records.some(r=>!r.target.closest?.('.theme-board-layer')))scheduleDensity();});
 densityMount?.observe(api.stage,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-home-grid-hidden','data-drive-board-hidden','data-pro-suppressed']});
 scheduleDensity();
}
for(const event of ['tabloh-p7-appearance-changed','tabloh-pro-layout-changed','tabloh-autohome-card-layout-changed','tabloh-drive-board-visibility'])
 d.addEventListener(event,scheduleDensity);
root.addEventListener('resize',scheduleDensity);
function close({saved=false,focus=true}={}){
 const s=session;if(!s)return;
 clearDrag(s);session=null;
 root.clearInterval(s.timer);
 s.observer?.disconnect();
 if(!saved)s.api.preview(null);
 s.layer.remove();s.toolbar.remove();
 for(const [node,wasInert] of s.inert)node.inert=wasInert;
 delete d.body.dataset.themeBoardEditing;
 if(focus&&s.origin?.isConnected&&!s.origin.disabled)s.origin.focus({preventScroll:true});
}
function guarded(s){
 if(s!==session)return false;
 if(d.hidden||!s.api.ready(s.scope)){close({focus:!d.hidden});return false;}
 return true;
}
function geometry(s){
 if(!guarded(s))return;
 const base=s.layer.getBoundingClientRect();
 for(const [id,box] of s.boxes){
  const target=s.api.node(id);
  if(target&&!s.inert.has(target)){s.inert.set(target,target.inert);target.inert=true;}
  const live=s.frame.hidden.includes(id)?null:target?.getBoundingClientRect();
  box.hidden=!(live&&live.width>0&&live.height>0);
  if(box.hidden)continue;
  Object.assign(box.style,{left:live.left-base.left+'px',top:live.top-base.top+'px',width:live.width+'px',height:live.height+'px'});
  box.dataset.selected=String(id===s.selected);
  box.querySelector('.theme-board-move').setAttribute('aria-pressed',String(id===s.selected));
 }
 s.toolbar.querySelector('.theme-board-card').textContent=title(s.selected);
 s.remove.disabled=s.protected.includes(s.selected)||s.frame.hidden.includes(s.selected);
 s.replace.disabled=s.remove.disabled||!s.frame.hidden.length;
 if(s.variant)s.variant.value=s.frame.variants?.[s.selected]||'theme';
 s.tone.value=s.frame.tones[s.selected]||'#8094a8';
}
function refreshAdd(s){
 s.add.replaceChildren();
 const placeholder=make('option','',t('＋ إضافة كارت','＋ Add card'));placeholder.value='';s.add.append(placeholder);
 for(const id of s.frame.hidden){const option=make('option','',title(id));option.value=id;s.add.append(option);}
 s.add.disabled=!s.frame.hidden.length;
 s.replace.replaceChildren();
 const swapOption=make('option','',t('استبدال الكارت','Replace card'));swapOption.value='';s.replace.append(swapOption);
 for(const id of s.frame.hidden){const option=make('option','',title(id));option.value=id;s.replace.append(option);}
 s.replace.disabled=s.protected.includes(s.selected)||!s.frame.hidden.length;
}
function apply(s,next,{updateList=false}={}){
 if(!next||!guarded(s))return false;
 if(!s.api.preview(next,s.scope)){close();return false;}
 s.frame=next;
 geometry(s);if(updateList)refreshAdd(s);
 s.status.textContent='';
 return true;
}
function dragBounds(rect,grip,dx,dy,bounds){
 const clamp=(value,a,b)=>Math.max(a,Math.min(value,b));
 const w=Math.min(24,rect.right-rect.left),h=Math.min(24,rect.bottom-rect.top);
 if(grip==='move'){
  const x=clamp(dx,-rect.left,bounds.width-rect.right),y=clamp(dy,-rect.top,bounds.height-rect.bottom);
  return {left:rect.left+x,top:rect.top+y,right:rect.right+x,bottom:rect.bottom+y};
 }
 return {left:grip.includes('w')?clamp(rect.left+dx,0,rect.right-w):rect.left,
  top:grip.includes('n')?clamp(rect.top+dy,0,rect.bottom-h):rect.top,
  right:grip.includes('e')?clamp(rect.right+dx,rect.left+w,bounds.width):rect.right,
  bottom:grip.includes('s')?clamp(rect.bottom+dy,rect.top+h,bounds.height):rect.bottom};
}
function positionGuide(node,r){
 Object.assign(node.style,{translate:r.left+'px '+r.top+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'});
}
function clearDrag(s){
 if(!s.drag)return;
 if(s.drag.raf!==null)root.cancelAnimationFrame(s.drag.raf);
 s.boxes.get(s.drag.id)?.removeAttribute('data-dragging');
 s.ghost.hidden=true;s.dropTarget.hidden=true;
 s.drag=null;
}
function gesture(s,node,id,grip){
 node.onpointerdown=e=>{
  if(e.button!==0||s.drag||!guarded(s))return;
  e.preventDefault();e.stopPropagation();
  s.selected=id;geometry(s);
  const layer=s.layer.getBoundingClientRect(),box=s.boxes.get(id),r=box.getBoundingClientRect();
  if(!r.width||!r.height)return;
  node.setPointerCapture(e.pointerId);
  const css=root.getComputedStyle(s.api.stage),index=s.slots.indexOf(id);
  const px=(layer.width+(parseFloat(css.columnGap)||0))/SIZE,py=(layer.height+(parseFloat(css.rowGap)||0))/SIZE;
  const region={left:r.left-layer.left,top:r.top-layer.top,right:r.right-layer.left,bottom:r.bottom-layer.top};
  s.drag={id,index,grip,key:e.pointerId,x:e.clientX,y:e.clientY,px,py,region,layer,raf:null,base:copy(s.frame)};
  s.status.textContent='';
 };
 const update=(drag,x,y)=>{
  const rx=x-drag.x,ry=y-drag.y;
  const dx=Math.round(rx/drag.px),dy=Math.round(ry/drag.py);
  let target=-1;
  if(grip==='move'){
   target=s.slots.findIndex(other=>{
    if(other===id||drag.base.hidden.includes(other))return false;
    const box=s.boxes.get(other);
    if(!box||box.hidden)return false;
    const b=box.getBoundingClientRect();
    return x>=b.left&&x<b.right&&y>=b.top&&y<b.bottom;
   });
  }
  return {rx,ry,next:drop(drag.base,s.slots,drag.index,grip,dx,dy,target,s.protected,s.api.valid)};
 };
 node.onpointermove=e=>{
  const drag=s.drag;if(!drag||drag.key!==e.pointerId||!guarded(s))return;
  drag.latest={x:e.clientX,y:e.clientY};
  if(drag.raf!==null)return;
  drag.raf=root.requestAnimationFrame(()=>{
   drag.raf=null;if(s.drag!==drag||!guarded(s))return;
   const {rx,ry,next}=update(drag,drag.latest.x,drag.latest.y);
   if(!drag.moved&&Math.abs(rx)+Math.abs(ry)<4)return;
   drag.moved=true;s.boxes.get(id).dataset.dragging='true';
   s.ghost.hidden=false;s.ghost.textContent=title(id);s.ghost.dataset.blocked=String(!next);
   positionGuide(s.ghost,dragBounds(drag.region,grip,rx,ry,drag.layer));
   s.dropTarget.hidden=!next;
   if(next){
    const [r,c,b,a]=rect(next.cells[drag.index]),[sr,sc,sb,sa]=rect(drag.base.cells[drag.index]);
    positionGuide(s.dropTarget,{left:drag.region.left+(c-sc)*drag.px,top:drag.region.top+(r-sr)*drag.py,right:drag.region.right+(a-sa)*drag.px,bottom:drag.region.bottom+(b-sb)*drag.py});
   }
  });
 };
 const end=(e,revert)=>{
  const drag=s.drag;if(!drag||drag.key!==e.pointerId)return;
  const next=revert?null:update(drag,e.clientX,e.clientY).next;
  const moved=drag.moved||Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y)>=4;
  clearDrag(s);
  if(revert||!moved||!guarded(s))return;
  if(next)apply(s,next);
  else s.status.textContent=t('الكارت فضل في مكانه: النقل أو التبديل هنا مش متاح.','Card kept in place: it cannot move or swap here.');
 };
 node.onpointerup=e=>end(e,false);
 node.onpointercancel=node.onlostpointercapture=e=>end(e,true);
 node.onclick=()=>{if(guarded(s)){s.selected=id;geometry(s)}};
 node.onkeydown=e=>{
  const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!step||!guarded(s))return;
  e.preventDefault();s.selected=id;
  if(!apply(s,place(s.frame,s.slots.indexOf(id),grip,...step,s.api.valid)))
   s.status.textContent=t('مفيش مساحة في الاتجاه ده.','No room in that direction.');
 };
}
function open(origin){
 if(session)return true;
 const mode=d.body.dataset.runtime,adapter=adapters.get(mode);
 if(!adapter)return false;
 const seed=adapter.begin();if(!seed)return false;
 const layout=root.TablohThemeDefinitions?.themes[seed.scope.theme]?.surfaces[mode];
 if(!layout||layout.cards.map(c=>c.id).join(',')!==seed.slots.join(','))return false;
 const api=adapter,layer=make('div','theme-board-layer'),toolbar=make('section','theme-board-toolbar');
 layer.setAttribute('role','group');layer.setAttribute('aria-label',t('لوحة الثيم','Theme board'));
 toolbar.setAttribute('aria-label',t('أدوات لوحة الثيم','Theme board controls'));
 const s={api,layer,toolbar,origin,scope:seed.scope,frame:seed.frame,slots:seed.slots,protected:seed.protected||['map'],selected:seed.slots.find(id=>!seed.frame.hidden.includes(id)),boxes:new Map(),inert:new Map()};
 if(!s.selected)return false;
 s.dropTarget=make('div','theme-board-drop-target');s.dropTarget.hidden=true;s.dropTarget.setAttribute('aria-hidden','true');
 s.ghost=make('div','theme-board-drag-ghost');s.ghost.hidden=true;s.ghost.setAttribute('aria-hidden','true');
 layer.append(s.dropTarget,s.ghost);
 s.status=make('p','theme-board-status');s.status.setAttribute('role','status');
 s.add=make('select');s.add.setAttribute('aria-label',t('إضافة كارت','Add card'));
 s.add.onchange=()=>{if(!guarded(s))return;const id=s.add.value;if(!id)return;const next=show(s.frame,s.slots,id,s.api.valid);
  if(next){s.selected=id;apply(s,next,{updateList:true});}
  else{s.status.textContent=t('صغّر أو اخفِ كارت الأول عشان تفضّي مكان.','Resize or hide a card to make room first.');s.add.value='';}
 };
 s.replace=make('select');s.replace.setAttribute('aria-label',t('استبدال الكارت المختار','Replace selected card'));
 s.replace.onchange=()=>{
  if(!guarded(s)||s.protected.includes(s.selected))return;
  const id=s.replace.value,i=s.slots.indexOf(s.selected),j=s.slots.indexOf(id);
  if(i<0||j<0||!s.frame.hidden.includes(id))return;
  const next=copy(s.frame);next.cells[j]=next.cells[i];next.hidden=next.hidden.filter(x=>x!==id).concat(s.selected);
  if(s.api.valid(next)){s.selected=id;apply(s,next,{updateList:true});}
  else{s.replace.value='';s.status.textContent=t('المقاس الحالي مش مناسب للكارت الجديد.','The new card does not fit this space.');}
 };
 if(s.api.shapes){
  s.variant=make('select');s.variant.setAttribute('aria-label',t('شكل الكارت','Card shape'));
  for(const [id,a,b] of [['theme','شكل الثيم','Theme shape'],['soft','حواف دائرية','Rounded'],['square','حواف مستقيمة','Square']]){
   const o=make('option','',t(a,b));o.value=id;s.variant.append(o);
  }
  s.variant.onchange=()=>{if(!guarded(s))return;const next=copy(s.frame);if(s.variant.value==='theme')delete next.variants[s.selected];else next.variants[s.selected]=s.variant.value;apply(s,next);};
 }
 s.remove=button(t('إخفاء الكارت','Hide card'),()=>{
  if(!guarded(s)||s.protected.includes(s.selected))return;
  const next=copy(s.frame);next.hidden.push(s.selected);
  s.selected=s.slots.find(id=>!next.hidden.includes(id));apply(s,next,{updateList:true});
 });
 s.tone=make('input');s.tone.type='color';s.tone.setAttribute('aria-label',t('لون الكارت','Card color'));
 s.tone.onchange=()=>{if(!guarded(s))return;const next=copy(s.frame);next.tones[s.selected]=s.tone.value;apply(s,next);};
 const resetTone=button(t('لون الثيم','Theme color'),()=>{if(!guarded(s))return;const next=copy(s.frame);delete next.tones[s.selected];apply(s,next);});
 const save=button(t('حفظ','Save'),()=>{
  if(!guarded(s))return;
  if(s.api.save(s.frame,s.scope))close({saved:true});
  else s.status.textContent=t('تعذّر حفظ اللوحة.','Could not save the board.');
 });
 const definition=root.TablohThemeDefinitions.themes[seed.scope.theme];
 const row=make('div','theme-board-toolbar-row'),tools=make('div','theme-board-tools');
 tools.id='theme-board-card-tools';tools.hidden=true;
 const more=button(t('خيارات الكارت','Card options'),()=>{
  if(!guarded(s))return;
  clearDrag(s);tools.hidden=!tools.hidden;
  more.setAttribute('aria-expanded',String(!tools.hidden));
  geometry(s);
 });
 more.setAttribute('aria-controls',tools.id);more.setAttribute('aria-expanded','false');
 const label=make('div','theme-board-toolbar-label');
 label.append(make('span','theme-board-id',t(definition.title.ar,definition.title.en)+' · '+(mode==='drive'?'Drive Mode':'AutoHome')),make('strong','theme-board-card'));
 row.append(label,more,button(t('إلغاء','Cancel'),()=>close()),save);
 tools.append(s.add,s.replace,s.remove,s.tone,resetTone,...(s.variant?[s.variant]:[]));
 toolbar.append(row,tools,s.status);
 for(const id of s.slots){
  const box=make('div','theme-board-box');box.dataset.boardCard=id;
  const move=button('✥ '+title(id),()=>{});move.className='theme-board-move';
  move.setAttribute('aria-label',t('حرّك ','Move ')+title(id));gesture(s,move,id,'move');box.append(move);
  for(const edge of edges){
   const grip=button('',()=>{});grip.className='theme-board-handle';grip.dataset.boardHandle=edge;
   grip.setAttribute('aria-label',t('غيّر الحجم: ','Resize: ')+title(id)+' '+edge);gesture(s,grip,id,edge);box.append(grip);
  }
  s.boxes.set(id,box);layer.append(box);
 }
 session=s;d.body.dataset.themeBoardEditing='true';
 for(const node of api.stage.children){s.inert.set(node,node.inert);node.inert=true;}
 // The editor replaces the app dock with an in-flow row. The board and its
 // handles resize together above the controls, so neither can be covered.
 api.stage.append(layer);api.stage.after(toolbar);
 if(!apply(s,s.frame,{updateList:true}))return false;
 if(root.ResizeObserver){s.observer=new root.ResizeObserver(()=>geometry(s));s.observer.observe(api.stage);}
 s.timer=root.setInterval(()=>guarded(s),250);
 layer.querySelector('[data-selected=true] button')?.focus({preventScroll:true});
 return true;
}
d.addEventListener('keydown',e=>{if(session&&e.key==='Escape'){e.preventDefault();close();}});
d.addEventListener('visibilitychange',()=>{if(session)guarded(session);});
for(const ev of ['tabloh-speed-reading','tabloh-speed','tabloh-drive-navigation-summary','tabloh-trip-summary','resize'])
 root.addEventListener(ev,()=>{root.queueMicrotask(()=>{if(session)geometry(session);});});
d.addEventListener('tabloh-p7-appearance-changed',()=>{if(session)guarded(session);});
root.addEventListener('pagehide',()=>close({focus:false}));
root.TablohThemeBoard=Object.freeze({open,register});
})(globalThis);
