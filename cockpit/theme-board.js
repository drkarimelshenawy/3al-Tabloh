/* Shared direct-manipulation board. Surface adapters own real cards and storage. */
(function(root){
'use strict';
const SIZE=12;
const edges=['nw','ne','sw','se','n','e','s','w'];
const copy=frame=>({cells:frame.cells.slice(),hidden:frame.hidden.slice(),tones:{...frame.tones},variants:{...frame.variants},...(frame.widgets?{widgets:{...frame.widgets}}:{}),...(Array.isArray(frame.spaces)?{spaces:frame.spaces.slice()}:{})});
const rect=area=>typeof area==='string'?area.split('/').map(Number):[];
function validSpaces(frame,slots){
 if(frame.spaces===undefined)return true;
 if(!Array.isArray(frame.spaces)||frame.spaces.length>32)return false;
 const reserved=frame.cells.filter((_,i)=>!frame.hidden.includes(slots[i])).map(rect);
 for(const area of frame.spaces){
  const pos=rect(area),[r,c,b,e]=pos;
  if(pos.length!==4||!pos.every(Number.isInteger)||r<1||c<1||b>13||e>13||b-r<2||e-c<2)return false;
  if(reserved.some(([y,x,z,w])=>r<z&&b>y&&c<w&&e>x))return false;
  reserved.push(pos);
 }
 return true;
}
function fromTemplate(frame,slots,spaces,required,valid){
 if(!Array.isArray(spaces)||spaces.length<=required.length||required.some(id=>!slots.includes(id)))return null;
 const next=copy(frame);
 next.spaces=spaces.slice(required.length);
 next.hidden=slots.filter(id=>!required.includes(id));
 next.cells=slots.map(id=>required.includes(id)?spaces[required.indexOf(id)]:'2/2/5/5');
 return validSpaces(next,slots)&&valid(next)?next:null;
}
function fillSpace(frame,slots,id,index,valid){
 if(!frame.spaces?.[index]||!frame.hidden.includes(id)||!slots.includes(id))return null;
 const next=copy(frame);
 next.cells[slots.indexOf(id)]=next.spaces.splice(index,1)[0];
 next.hidden=next.hidden.filter(x=>x!==id);
 return validSpaces(next,slots)&&valid(next)?next:null;
}
function resizeWithin(grip,dx,dy,attempt){
 const exact=attempt(dx,dy);if(exact||!edges.includes(grip))return exact;
 dx=Math.max(-SIZE,Math.min(SIZE,dx));dy=Math.max(-SIZE,Math.min(SIZE,dy));
 let best=null,score=Infinity;
 // Keep the best legal resize along the gesture and its free axis, without
 // shifting another widget or making the user hit an exact grid boundary.
 for(const [endX,endY] of [[dx,dy],[dx,0],[0,dy]]){
  const steps=Math.max(Math.abs(endX),Math.abs(endY));
  for(let i=1;i<=steps;i++){
   const x=Math.round(endX*i/steps),y=Math.round(endY*i/steps);
   const next=attempt(x,y);if(!next)break;
   const distance=(dx-x)**2+(dy-y)**2;
   if(distance<score){best=next;score=distance;}
  }
 }
 return best;
}
function moveSpace(frame,slots,index,grip,dx,dy,valid){
 return resizeWithin(grip,dx,dy,(x,y)=>{
  const area=candidate(frame.spaces?.[index],grip,x,y);
  if(!area)return null;
  const next=copy(frame);next.spaces[index]=area;
  return validSpaces(next,slots)&&valid(next)?next:null;
 });
}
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
function swap(frame,slots,index,target,protectedCards,valid){
 if(index===target||!slots[index]||!slots[target])return null;
 const ids=[slots[index],slots[target]];
 if(ids.some(id=>protectedCards.includes(id)||frame.hidden.includes(id)))return null;
 const next=copy(frame);
 [next.cells[index],next.cells[target]]=[next.cells[target],next.cells[index]];
 return valid(next)?next:null;
}
function replaceCard(frame,slots,from,to,protectedCards,valid){
 const i=slots.indexOf(from),j=slots.indexOf(to);
 if(i<0||j<0||protectedCards.includes(from)||frame.hidden.includes(from)||!frame.hidden.includes(to))return null;
 const next=copy(frame);next.cells[j]=next.cells[i];next.hidden=next.hidden.filter(id=>id!==to).concat(from);
 if(next.widgets)delete next.widgets[from];
 return valid(next)?next:null;
}
function drop(frame,slots,index,grip,dx,dy,target,protectedCards,valid){
 if(grip==='move'&&target>=0&&target<slots.length&&target!==index)return swap(frame,slots,index,target,protectedCards,valid);
 return resizeWithin(grip,dx,dy,(x,y)=>place(frame,index,grip,x,y,valid));
}
function show(frame,slots,id,valid,{expand=false}={}){
 const index=slots.indexOf(id);if(index<0||!frame.hidden.includes(id))return null;
 if(frame.spaces)for(const i of frame.spaces.keys()){const placed=fillSpace(frame,slots,id,i,valid);if(placed)return placed;}
 const fits=next=>validSpaces(next,slots)&&valid(next);
 const next=copy(frame);next.hidden=next.hidden.filter(x=>x!==id);if(fits(next))return next;
 const [r,c,b,e]=rect(next.cells[index]);
 const initialH=b-r,initialW=e-c;
 const dimensions=[];
 for(let h=2;h<=(expand?SIZE:initialH);h++)for(let w=2;w<=(expand?SIZE:initialW);w++)dimensions.push([h,w]);
 // Native providers can need bigger cells than the generic placeholder.
 // Try sizes closest to the saved default first; never resize other widgets.
 dimensions.sort(([h,w],[j,k])=>(Math.abs(h-initialH)+Math.abs(w-initialW))-(Math.abs(j-initialH)+Math.abs(k-initialW))||h-j||w-k);
 for(const [h,w] of dimensions){
  for(let y=1;y+h<=SIZE+1;y++)for(let x=1;x+w<=SIZE+1;x++){
   next.cells[index]=[y,x,y+h,x+w].join('/');
   if(fits(next))return next;
  }
 }
 return null;
}
function gridAxis(tracks,span,offset,gap){
 const values=String(tracks).trim().split(/\s+/);
 const sizes=values.length===SIZE&&values.every(n=>/^\d+(?:\.\d+)?px$/.test(n))
  ?values.map(parseFloat):Array(SIZE).fill(Math.max(0,(span-(SIZE-1)*gap)/SIZE));
 const lines=[offset];
 for(let i=0;i<SIZE;i++)lines.push(lines[i]+sizes[i]+(i===SIZE-1?0:gap));
 return {lines,gap};
}
function gridDelta(axis,line,delta,end=false){
 const {lines,gap}=axis,edge=i=>lines[i]-(end&&i>0&&i<SIZE?gap:0),target=edge(line-1)+delta;
 let best=line-1;for(let i=0;i<lines.length;i++){
  if(Math.abs(target-edge(i))<Math.abs(target-edge(best)))best=i;
 }
 return best+1-line;
}

if(typeof module==='object'&&module.exports)module.exports={candidate,place,show,drop,swap,replaceCard,validSpaces,fromTemplate,fillSpace,moveSpace,gridAxis,gridDelta};
const d=root.document;if(!d)return;
const t=(a,b)=>d.documentElement.lang?.startsWith('ar')?a:b;
const make=(tag,cls,label)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(label)n.textContent=label;return n;};
const button=(label,handler)=>{const b=make('button','',label);b.type='button';b.onclick=handler;return b;};
const isNativeWidget=id=>root.TablohAndroidWidgets?.ids.includes(id)===true;
const title=(id,s)=>s?.frame.widgets?.[id]?.label||(()=>{const card=root.TablohThemeDefinitions?.cards[id];return card?t(card.ar,card.en):id;})();
const nativeIds=(s,frame)=>new Set(s.slots.flatMap(id=>!frame.hidden.includes(id)&&frame.widgets?.[id]?.id?[frame.widgets[id].id]:[]));
function validWidgetSizes(s,frame,before=s.frame,grid){
 const live=Object.keys(frame.widgets||{}).filter(id=>!frame.hidden.includes(id));if(!live.length)return true;
 grid??=boardGrid(s);
 for(const id of live){
  const i=s.slots.indexOf(id),w=frame.widgets[id],area=frame.cells[i];
  if(i<0||!area)return false;
  const prior=before.widgets?.[id],existing=prior?.id===w.id&&!before.hidden.includes(id);
  if(existing&&area===before.cells[i])continue; // a smaller viewport must not prevent entering edit mode
  const rect=spaceRect(s,area,grid);
  if(!root.TablohAndroidWidgets.fits(w,rect.right-rect.left,rect.bottom-rect.top))return false;
  if(!existing)continue;
  const [r,c,b,e]=area.split('/').map(Number),[r0,c0,b0,e0]=before.cells[i].split('/').map(Number);
  if((!(w.resizeMode&1)&&e-c!==e0-c0)||(!(w.resizeMode&2)&&b-r!==b0-r0))return false;
 }
 return true;
}
const boardValid=(s,frame,grid)=>validSpaces(frame,s.slots)&&s.api.valid(frame)&&validWidgetSizes(s,frame,s.frame,grid);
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
  for(const card of root.TablohThemeDefinitions.catalogue(layout,mode)){const node=api.node(card.id);if(node)wanted.set(node,card.id);}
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
 const keep=saved?nativeIds(s,s.frame):s.originalWidgets;
 const managed=new Set([...s.originalWidgets,...s.addedWidgets]);
 for(const id of managed)if(!keep.has(id))root.TablohAndroidWidgets?.remove(id);
 root.clearInterval(s.timer);
 s.observer?.disconnect();
 if(!saved)s.api.preview(null);
 s.picker?.close();s.picker?.remove();s.layer.remove();s.toolbar.remove();
 for(const [node,wasInert] of s.inert)node.inert=wasInert;
 delete d.body.dataset.themeBoardEditing;
 if(focus&&s.origin?.isConnected&&!s.origin.disabled)s.origin.focus({preventScroll:true});
}
let boardNoticeTimer=0;
function layoutNotice(text){
 const old=d.querySelector('.theme-board-notice');old?.remove();root.clearTimeout(boardNoticeTimer);
 const notice=make('p','theme-board-notice',text);notice.setAttribute('role','status');d.body.append(notice);
 boardNoticeTimer=root.setTimeout(()=>notice.remove(),3500);
}
function guarded(s){
 if(s!==session)return false;
 if(d.hidden&&s.awaitingWidget)return false;
 if(d.hidden||!s.api.ready(s.scope)){
  const rotated=(['landscape','wide'].includes(s.scope.mode)!==root.matchMedia('(orientation:landscape)').matches);
  const edited=s.history.length>0;
  close({focus:!d.hidden});
  if(rotated&&edited&&!d.hidden&&d.body.dataset.drivingSafety!=='active')layoutNotice(t(
   'غيّرت الاتجاه. التعديلات اللي ما حفظتهاش ما اتطبقتش.',
   'Orientation changed. Unsaved edits were not applied.'));
  return false;
 }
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
  const move=box.querySelector('.theme-board-move');move.setAttribute('aria-pressed',String(id===s.selected));move.textContent='✥ '+title(id,s);
  const mode=isNativeWidget(id)?s.frame.widgets?.[id]?.resizeMode||0:3;
  box.dataset.resizeAxis=mode===1?'x':mode===2?'y':mode===3?'both':'none';
  for(const handle of box.querySelectorAll('.theme-board-handle')){
   const axis=handle.dataset.boardHandle;
   handle.hidden=(/[ew]/.test(axis)&&!(mode&1))||(/[ns]/.test(axis)&&!(mode&2));
  }
 }
 for(const [i,box] of s.emptyBoxes.entries())drawSpace(s,i,box,s.frame.spaces[i]);
 s.toolbar.querySelector('.theme-board-card').textContent=s.selected?title(s.selected,s):t('خانات فارغة','Empty slots');
 if(s.maquettePicker){
  s.maquettePicker.hidden=s.selected!=='maquette'||s.frame.hidden.includes('maquette');
  const variant=s.frame.variants?.maquette;
  s.maquettePicker.value=variant&&variant!=='theme'?variant:root.TablohMaquetteWidget.defaultVariant;
 }
 if(s.styles){
  const current=s.selected,enabled=!!current&&!s.frame.hidden.includes(current),allowed=(root.TablohThemeDefinitions.cards[current]?.variants||[]).filter(v=>v==='theme'||v==='soft'||v==='square'||v==='masar'&&s.scope.mode!=='drive'&&s.api.stage.ownerDocument.body.dataset.runtime==='autohome');
  s.styles.hidden=!enabled&&!s.redo.length;
  s.colour.disabled=!enabled;
  const key=allowed.join('|');
  if(s.styleSelect.dataset.choices!==key){
   s.styleSelect.dataset.choices=key;
   const names={theme:t('الافتراضي','Default appearance'),soft:t('حواف ناعمة','Rounded'),square:t('حواف حادة','Square'),masar:t('مسار','Masar')};
   s.styleSelect.replaceChildren(...allowed.map(v=>{const o=make('option','',names[v]);o.value=v;return o;}));
  }
  s.styleSelect.hidden=allowed.length<2;
  s.styleSelect.value=s.frame.variants[current]||'theme';
  s.colour.hidden=current==='maquette';
  s.colour.value=s.frame.tones[current]||'#364454';
  if(s.maquettePaint){
   s.maquettePaint.hidden=current!=='maquette';
   s.maquettePaint.value=(root.TablohMaquetteWidget.paints||[]).some(row=>row[0]===s.frame.tones[current])?s.frame.tones[current]:'';
  }
  s.resetColour.disabled=!s.frame.tones[current];
 }
 s.remove.disabled=!s.selected||s.protected.includes(s.selected)||s.frame.hidden.includes(s.selected);
 refreshActions(s);
 s.undo.disabled=!s.history.length;s.redoButton.disabled=!s.redo.length;
}
function refreshActions(s){
 const index=s.slots.indexOf(s.selected),valid=frame=>boardValid(s,frame);
 const options=[
  [s.replace,t('استبدال','Replace'),s.frame.hidden.filter(id=>!isNativeWidget(id)).map(id=>[id,!!replaceCard(s.frame,s.slots,s.selected,id,s.protected,valid)])],
  [s.swapPicker,t('تبديل المكان مع…','Swap positions with…'),s.slots.filter(id=>id!==s.selected&&!s.frame.hidden.includes(id)&&!s.protected.includes(id)).map(id=>[id,!!swap(s.frame,s.slots,index,s.slots.indexOf(id),s.protected,valid)])]
 ];
 for(const [select,label,rows] of options){
  const signature=JSON.stringify(rows.map(([id,available])=>[id,available,title(id,s)]));
  if(select.dataset.choices!==signature){
   select.dataset.choices=signature;
   const placeholder=make('option','',label);placeholder.value='';select.replaceChildren(placeholder);
   for(const [id,enabled] of rows){const option=make('option','',title(id,s));option.value=id;option.disabled=!enabled;select.append(option);}
  }
  select.value='';select.disabled=!rows.some(([,enabled])=>enabled);
 }
}
function openWidgetPicker(s,trigger,index=null){
 if(!guarded(s)||s.picker?.open)return;
 const dialog=make('dialog','theme-board-picker'),header=make('header'),heading=make('h2','',t('إضافة ويدجت','Add widget'));
 heading.id='themeBoardPickerTitle';dialog.setAttribute('aria-labelledby',heading.id);
 const end=()=>{if(dialog.open)dialog.close();};
 const cancel=button(t('إلغاء','Cancel'),end);
 header.append(heading,cancel);
 const list=make('div','theme-board-widget-list');
 const applyWidget=id=>index===null?show(s.frame,s.slots,id,f=>boardValid(s,f)):fillSpace(s.frame,s.slots,id,index,f=>boardValid(s,f));
 let available=0;
 for(const id of s.frame.hidden){
  if(isNativeWidget(id))continue;
  const option=button(title(id),()=>{
   if(!guarded(s))return;
   const next=applyWidget(id);
   if(!next)return;
   end();
   if(apply(s,next,{selected:id,updateList:true}))s.boxes.get(id)?.querySelector('.theme-board-move')?.focus({preventScroll:true});
  });
  option.dataset.widgetId=id;
  option.disabled=!applyWidget(id);if(!option.disabled)available++;
  list.append(option);
 }
 dialog.addEventListener('close',()=>{
  dialog.remove();if(s.picker===dialog)s.picker=null;
  if(s===session&&trigger?.isConnected&&d.activeElement===d.body)trigger.focus({preventScroll:true});
 },{once:true});
 const note=make('p','theme-board-picker-tip',available
  ?t('اختار ويدجت عشان يتحط على اللوحة.','Choose a widget to place it on the board.')
  :s.frame.hidden.length
   ?t('مفيش مساحة كفاية. صغّر ويدجت أو فضّي خانة الأول.','Not enough room. Resize a widget or free up a slot first.')
   :t('كل الويدجتس المتاحة موجودة على اللوحة.','All available widgets are already on the board.'));
 dialog.append(header,note,list);
 if(s.scope.mode&&d.body.dataset.runtime==='autohome'&&root.TablohAndroidWidgets?.available()&&s.slots.some(isNativeWidget)){
  const tabs=make('nav','theme-board-widget-tabs'),apps=make('section','theme-board-native-groups'),appStatus=make('p','theme-board-picker-tip');
  appStatus.setAttribute('role','status');apps.hidden=true;apps.append(appStatus);
  const internal=button(t('ع التابلوه','Tabloh widgets'),()=>select(false)),external=button(t('ويدجتس التطبيقات','App widgets'),()=>select(true));
  internal.setAttribute('aria-pressed','true');external.setAttribute('aria-pressed','false');tabs.append(internal,external);
  dialog.insertBefore(tabs,note);dialog.append(apps);
  let providers=null,request=null,filter,groups;
  function select(system){
   if(!guarded(s)||s.awaitingWidget)return;
   internal.setAttribute('aria-pressed',String(!system));external.setAttribute('aria-pressed',String(system));
   note.hidden=list.hidden=system;apps.hidden=!system;
   if(!system||providers)return;
   if(request)return;
   appStatus.textContent=t('بنجيب ويدجتس التطبيقات…','Loading installed widgets…');
   request=root.TablohAndroidWidgets.list().then(result=>{
    if(!dialog.open)return;
    providers=Array.isArray(result?.providers)?result.providers.filter(p=>typeof p?.key==='string'&&p.key.length<=350).slice(0,1000):[];
    filter=make('input','theme-board-picker-search');filter.type='search';
    filter.placeholder=t('ابحث باسم التطبيق أو الويدجت','Search apps or widgets');filter.setAttribute('aria-label',filter.placeholder);
    groups=make('div');apps.append(filter,groups);filter.oninput=paintProviders;
    paintProviders();
   }).catch(()=>{if(dialog.open)appStatus.textContent=t('القائمة ما فتحتش. بدّل التبويب وحاول تاني.','Could not load the list. Switch tabs and retry.');})
   .finally(()=>{request=null;});
  }
  function paintProviders(){
   groups.replaceChildren();const query=filter.value.normalize('NFKC').toLowerCase().trim(),byApp=new Map();
   for(const provider of providers){
    const app=String(provider.app||provider.label||'Android').slice(0,120);
    if(![app,String(provider.label||'')].some(s=>s.normalize('NFKC').toLowerCase().includes(query)))continue;
    if(!byApp.has(app))byApp.set(app,[]);byApp.get(app).push(provider);
   }
   appStatus.textContent=byApp.size?'':t('مفيش ويدجتس تطبيقات مطابقة.','No matching app widgets.');
   for(const [app,widgets] of [...byApp].sort((a,b)=>a[0].localeCompare(b[0]))){
    const detail=make('details'),summary=make('summary','',app+' · '+widgets.length);detail.append(summary);groups.append(detail);
    let loaded=false;
    detail.addEventListener('toggle',()=>{
     if(!detail.open||loaded)return;loaded=true;
     for(const provider of widgets){
      const choice=button(String(provider.label||app).slice(0,120),()=>addProvider(provider));choice.className='native-widget-choice';
      const dimensions=make('small','',Math.max(0,Number(provider.minWidth)||0)+' × '+Math.max(0,Number(provider.minHeight)||0)+' dp');
      choice.append(dimensions);detail.append(choice);
      if(widgets.length<=12)void root.TablohAndroidWidgets.preview(provider.key).then(result=>{
       if(choice.isConnected&&/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(result?.image||'')&&result.image.length<400000){
        const img=make('img');img.alt='';img.src=result.image;choice.prepend(img);
       }
      }).catch(()=>{});
     }
    });
   }
  }
  function locate(provider){
   const id=s.frame.hidden.find(isNativeWidget);if(!id)return null;
   const frame=copy(s.frame);
   frame.widgets={...frame.widgets,[id]:provider};
   // Avoid duplicating an existing system ID; the probe before binding is local only.
   const grid=boardGrid(s),valid=f=>boardValid(s,f,grid);
   const next=index===null?show(frame,s.slots,id,valid,{expand:true}):fillSpace(frame,s.slots,id,index,valid);
   return next?{id,next}:null;
  }
  const retryText=t('الويدجت ما اتضافش. تقدر تختاره تاني.','Widget not added. You can choose it again.');
  async function addProvider(p){
   if(!guarded(s)||s.awaitingWidget)return;
   const metadata=root.TablohAndroidWidgets.widgetData({...p,id:Number.MAX_SAFE_INTEGER});
   const proposed=metadata&&locate(metadata);
   if(!proposed){appStatus.textContent=t('مقاس الخانة مش مناسب للويدجت ده. غيّر مقاسها أو اختار خانة تانية.','This widget does not fit this slot. Resize the slot or choose another.');return}
   let result=null;s.awaitingWidget=true;
   appStatus.textContent=t('كمّل موافقة أندرويد أو إعداد الويدجت.','Complete Android permission or the widget setup.');
   try{result=await root.TablohAndroidWidgets.bind(p.key)}catch{}
   finally{s.awaitingWidget=false;}
   const binding=root.TablohAndroidWidgets.widgetData({...p,...result,id:result?.id});
   if(!binding){if(dialog.open)appStatus.textContent=retryText;return;}
   if(!guarded(s)||!dialog.open){root.TablohAndroidWidgets.remove(binding.id);return;}
   const placed=locate(binding);
   if(!placed){root.TablohAndroidWidgets.remove(binding.id);appStatus.textContent=retryText;return;}
   s.addedWidgets.add(binding.id);end();
   if(apply(s,placed.next,{selected:placed.id,updateList:true}))s.boxes.get(placed.id)?.querySelector('.theme-board-move')?.focus({preventScroll:true});
  }
 }
 s.picker=dialog;d.body.append(dialog);
 dialog.showModal();
}
function apply(s,next,{updateList=false,selected=s.selected,remember=true,replaying=false}={}){
 if(!next||!guarded(s))return false;
 if(replaying?!(validSpaces(next,s.slots)&&s.api.valid(next)):!boardValid(s,next))return false;
 if(!s.api.preview(next,s.scope)){close();return false;}
 if(remember&&JSON.stringify(next)!==JSON.stringify(s.frame)){
  s.history.push({frame:copy(s.frame),selected:s.selected});
  s.redo=[];
  if(s.history.length>40)s.history.shift();
 }
 s.selected=selected;s.frame=next;
 s.protected=Array.isArray(next.spaces)?s.templateProtected:s.originalProtected;
 renderSpaces(s);
 geometry(s);
 s.status.textContent='';
 return true;
}
function boardGrid(s){
 const box=s.layer.getBoundingClientRect(),css=root.getComputedStyle(s.api.stage);
 const len=key=>parseFloat(css[key])||0,left=len('paddingLeft'),top=len('paddingTop');
 return {
  x:gridAxis(css.gridTemplateColumns,box.width-left-len('paddingRight'),left,len('columnGap')),
  y:gridAxis(css.gridTemplateRows,box.height-top-len('paddingBottom'),top,len('rowGap'))
 };
}
function spaceRect(s,area,grid=boardGrid(s)){
 const [r,c,b,e]=rect(area),{x,y}=grid;
 return {left:x.lines[c-1],top:y.lines[r-1],right:x.lines[e-1]-(e<=SIZE?x.gap:0),bottom:y.lines[b-1]-(b<=SIZE?y.gap:0)};
}
function gestureDelta(grid,area,grip,dx,dy){
 const [r,c,b,e]=rect(area);
 return [gridDelta(grid.x,grip.includes('e')&&grip!=='move'?e:c,dx,grip!=='move'&&grip.includes('e')),
  gridDelta(grid.y,grip.includes('s')?b:r,dy,grip.includes('s'))];
}
function drawSpace(s,index,node,area){
 if(!area)return;
 const r=spaceRect(s,area);
 Object.assign(node.style,{left:r.left+'px',top:r.top+'px',width:Math.max(0,r.right-r.left)+'px',height:Math.max(0,r.bottom-r.top)+'px'});
}
function dragSpace(s,handle,index,grip){
 let drag=null;
 handle.onpointerdown=e=>{
  if(e.button!==0||e.isPrimary===false||s.drag||s.spacePointer!=null||!guarded(s))return;
  e.preventDefault();e.stopPropagation();
  handle.setPointerCapture(e.pointerId);s.spacePointer=e.pointerId;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,grid:boardGrid(s)};
 };
 const nextAt=e=>moveSpace(s.frame,s.slots,index,grip,...gestureDelta(drag.grid,s.frame.spaces[index],grip,e.clientX-drag.x,e.clientY-drag.y),s.api.valid);
 handle.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId||!guarded(s))return;
  const next=nextAt(e);
  s.dropTarget.hidden=!next;
  if(next)positionGuide(s.dropTarget,spaceRect(s,next.spaces[index]));
 };
 handle.onlostpointercapture=handle.onpointercancel=e=>{if(!drag||drag.id!==e.pointerId)return;drag=null;s.spacePointer=null;s.dropTarget.hidden=true};
 handle.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const next=nextAt(e);drag=null;s.spacePointer=null;s.dropTarget.hidden=true;
  if(next)apply(s,next);
  else s.status.textContent=t('الخانة مش هتتحرك: المساحة مش متاحة.','That space is not available.');
 };
 handle.onkeydown=e=>{
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!delta||!guarded(s))return;
  e.preventDefault();
  const next=moveSpace(s.frame,s.slots,index,grip,...delta,s.api.valid);
  if(next&&apply(s,next))s.emptyBoxes[index]?.querySelector('[data-space-grip="'+grip+'"]')?.focus({preventScroll:true});
 };
}
function renderSpaces(s){
 const signature=JSON.stringify([s.frame.spaces,s.frame.hidden]);
 if(s.spacesSignature===signature)return;
 s.spacesSignature=signature;
 for(const box of s.emptyBoxes)box.remove();
 s.emptyBoxes=(s.frame.spaces||[]).map((_,index)=>{
  const box=make('div','theme-board-empty');box.dataset.emptySlot=String(index);
  const add=button('＋',()=>openWidgetPicker(s,add,index));add.className='theme-board-space-add';
  add.setAttribute('aria-label',t('إضافة ويدجت في الخانة ','Add widget in slot ')+(index+1));
  add.setAttribute('aria-haspopup','dialog');
  for(const grip of ['move','n','e','s','w','se']){
   const handle=button(grip==='move'?'✥':'',()=>{});handle.className='theme-board-space-grip';
   handle.dataset.spaceGrip=grip;
   handle.setAttribute('aria-label',t(grip==='move'?'حرّك الخانة ':'غيّر حجم الخانة ',grip==='move'?'Move slot ':'Resize slot ')+(index+1)+' '+grip);
   dragSpace(s,handle,index,grip);box.append(handle);
  }
  box.append(add);s.layer.append(box);return box;
 });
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
  if(e.button!==0||e.isPrimary===false||s.drag||s.spacePointer!=null||!guarded(s))return;
  e.preventDefault();e.stopPropagation();
  s.selected=id;geometry(s);
  const layer=s.layer.getBoundingClientRect(),box=s.boxes.get(id),r=box.getBoundingClientRect();
  if(!r.width||!r.height)return;
  node.setPointerCapture(e.pointerId);
  const index=s.slots.indexOf(id),grid=boardGrid(s);
  const region={left:r.left-layer.left,top:r.top-layer.top,right:r.right-layer.left,bottom:r.bottom-layer.top};
  s.drag={id,index,grip,key:e.pointerId,x:e.clientX,y:e.clientY,grid,region,layer,raf:null,base:copy(s.frame)};
  s.status.textContent='';
 };
 const update=(drag,x,y)=>{
  const rx=x-drag.x,ry=y-drag.y;
  const [dx,dy]=gestureDelta(drag.grid,drag.base.cells[drag.index],grip,rx,ry);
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
  if(grip==='move'&&target<0&&!s.protected.includes(id)){
   const empty=s.emptyBoxes.findIndex(box=>{const b=box.getBoundingClientRect();return x>=b.left&&x<b.right&&y>=b.top&&y<b.bottom;});
   if(empty>=0){
    const next=copy(drag.base);
    [next.cells[drag.index],next.spaces[empty]]=[next.spaces[empty],next.cells[drag.index]];
    return {rx,ry,next:boardValid(s,next)?next:null};
   }
  }
  const next=drop(drag.base,s.slots,drag.index,grip,dx,dy,target,s.protected,frame=>boardValid(s,frame));
  return {rx,ry,next};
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
   s.ghost.hidden=false;s.ghost.textContent=title(id,s);s.ghost.dataset.blocked=String(!next);
   positionGuide(s.ghost,dragBounds(drag.region,grip,rx,ry,drag.layer));
   s.dropTarget.hidden=!next;
   if(next){
    const area=next.cells[drag.index],before=drag.base.cells[drag.index];
    const [r,c,b,e]=rect(area);
    positionGuide(s.dropTarget,spaceRect(s,area,drag.grid));
    if(grip!=='move'&&area!==before)s.ghost.textContent=title(id,s)+' · '+(e-c)+' × '+(b-r);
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
  if(!apply(s,place(s.frame,s.slots.indexOf(id),grip,...step,frame=>boardValid(s,frame))))
   s.status.textContent=t('مفيش مساحة في الاتجاه ده.','No room in that direction.');
 };
}
function open(origin,{template}={}){
 if(session)return true;
 const mode=d.body.dataset.runtime,adapter=adapters.get(mode);
 if(!adapter)return false;
 const seed=adapter.begin();if(!seed)return false;
 const layout=root.TablohThemeDefinitions?.themes[seed.scope.theme]?.surfaces[mode];
 if(!layout||root.TablohThemeDefinitions.catalogue(layout,mode).map(c=>c.id).join(',')!==seed.slots.join(','))return false;
 const api=adapter,layer=make('div','theme-board-layer'),toolbar=make('section','theme-board-toolbar');
 layer.setAttribute('role','group');layer.setAttribute('aria-label',t('لوحة الثيم','Theme board'));
 toolbar.setAttribute('aria-label',t('أدوات لوحة الثيم','Theme board controls'));
 const originalProtected=seed.protected||['map'],templateProtected=seed.templateProtected||originalProtected;
 const initial=template?fromTemplate(seed.frame,seed.slots,root.TablohThemeDefinitions.layoutPlan(template,mode,seed.scope.mode),templateProtected,api.valid):seed.frame;
 if(!initial)return false;
 const s={api,layer,toolbar,origin,scope:seed.scope,frame:initial,slots:seed.slots,originalProtected,templateProtected,protected:Array.isArray(initial.spaces)?templateProtected:originalProtected,selected:seed.slots.find(id=>!initial.hidden.includes(id)),boxes:new Map(),emptyBoxes:[],inert:new Map(),redo:[],history:template?[{frame:copy(seed.frame),selected:seed.slots.find(id=>!seed.frame.hidden.includes(id))}]:[]};
 s.originalWidgets=nativeIds(s,seed.frame);s.addedWidgets=new Set();
 s.dropTarget=make('div','theme-board-drop-target');s.dropTarget.hidden=true;s.dropTarget.setAttribute('aria-hidden','true');
 s.ghost=make('div','theme-board-drag-ghost');s.ghost.hidden=true;s.ghost.setAttribute('aria-hidden','true');
 layer.append(s.dropTarget,s.ghost);
 s.status=make('p','theme-board-status');s.status.setAttribute('role','status');
 s.add=button(t('＋ إضافة','＋ Add'),()=>openWidgetPicker(s,s.add));
 s.add.setAttribute('aria-label',t('إضافة ويدجت','Add widget'));
 s.add.setAttribute('aria-haspopup','dialog');
 s.replace=make('select');s.replace.setAttribute('aria-label',t('استبدال الكارت المختار','Replace selected card'));
 s.replace.onchange=()=>{
  if(!guarded(s))return;
  const id=s.replace.value;
  if(isNativeWidget(id))return;
  const next=replaceCard(s.frame,s.slots,s.selected,id,s.protected,f=>boardValid(s,f));
  if(next)apply(s,next,{selected:id});else geometry(s);
 };
 s.swapPicker=make('select');s.swapPicker.setAttribute('aria-label',t('تبديل مكان الويدجت','Swap widget positions'));
 s.swapPicker.onchange=()=>{
  if(!guarded(s))return;
  const next=swap(s.frame,s.slots,s.slots.indexOf(s.selected),s.slots.indexOf(s.swapPicker.value),s.protected,f=>boardValid(s,f));
  if(next)apply(s,next);else geometry(s);
 };
 s.remove=button(t('إزالة','Remove'),()=>{
  if(!guarded(s)||!s.selected||s.protected.includes(s.selected))return;
  const next=copy(s.frame);next.hidden.push(s.selected);if(next.widgets)delete next.widgets[s.selected];
  if(next.spaces)next.spaces.push(next.cells[s.slots.indexOf(s.selected)]);
  apply(s,next,{updateList:true,selected:s.slots.find(id=>!next.hidden.includes(id))});
 });
 s.remove.setAttribute('aria-label',t('إزالة الكارت','Remove card'));
 function replay(from,to){
  if(!guarded(s)||!from.length)return;
  clearDrag(s);
  const previous=from.at(-1),current={frame:copy(s.frame),selected:s.selected};
  // History recorded earlier in this transaction is trusted for provider-size
  // purposes; a viewport change still cannot bypass the adapter's guard.
  from.pop();to.push(current);
  if(!apply(s,previous.frame,{selected:previous.selected,remember:false,replaying:true})){
   to.pop();from.push(previous);if(s===session){geometry(s);s.status.textContent=t('مقدرناش نرجع الخطوة دي.','Could not restore this step.');}
  }
 }
 s.undo=button(t('تراجع','Undo'),()=>replay(s.history,s.redo));
 s.redoButton=button(t('إعادة','Redo'),()=>replay(s.redo,s.history));
 const cancel=button(t('إلغاء','Cancel'),()=>{if(guarded(s))close();});
 cancel.className='theme-board-cancel';
 const save=button(t('حفظ','Save'),()=>{
  if(!guarded(s))return;
  if(s.api.save(s.frame,s.scope))close({saved:true});
  else s.status.textContent=t('تعذّر حفظ اللوحة.','Could not save the board.');
 });
 const definition=root.TablohThemeDefinitions.themes[seed.scope.theme];
 const row=make('div','theme-board-toolbar-row');
 const label=make('div','theme-board-toolbar-label');
 label.append(make('span','theme-board-id',t(definition.title.ar,definition.title.en)+' · '+(mode==='drive'?'Drive Mode':'AutoHome')),make('strong','theme-board-card'));
 row.append(label,s.add,s.replace,s.remove,s.undo,cancel,save);
 toolbar.append(row);
 if(s.slots.includes('maquette')&&root.TablohMaquetteWidget){
  const picker=root.TablohMaquetteWidget.picker(d,d.documentElement.lang.startsWith('ar'));
  picker.onchange=()=>{
   if(!guarded(s)||s.selected!=='maquette'||!root.TablohMaquetteWidget.variants.includes(picker.value))return;
   const next=copy(s.frame);next.variants.maquette=picker.value;
   if(!apply(s,next))geometry(s);
  };
  s.maquettePicker=picker;toolbar.append(picker);
 }
 if(s.api.shapes!==false){
  const styles=make('details','theme-board-widget-styles');
  const summary=make('summary','',t('المزيد: تبديل وشكل','More: swap and style'));styles.append(summary);
  const line=make('div','theme-board-widget-options');
  s.styleSelect=make('select');s.styleSelect.setAttribute('aria-label',t('شكل الويدجت','Widget appearance'));
  s.colour=make('input');s.colour.type='color';s.colour.setAttribute('aria-label',t('لون الويدجت','Widget color'));
  s.resetColour=button(t('اللون الافتراضي','Default color'),()=>updateStyle('tones',null));
  function updateStyle(kind,value){
   if(!guarded(s)||!s.selected||s.frame.hidden.includes(s.selected))return;
   const next=copy(s.frame);
   if(value===null)delete next[kind][s.selected];else next[kind][s.selected]=value;
   apply(s,next);
  }
  s.styleSelect.onchange=()=>updateStyle('variants',s.styleSelect.value);
  s.colour.onchange=()=>updateStyle('tones',s.colour.value);
  line.append(s.swapPicker,s.redoButton,s.styleSelect,s.colour);
  if(s.slots.includes('maquette')&&root.TablohMaquetteWidget?.paintPicker){
   s.maquettePaint=root.TablohMaquetteWidget.paintPicker(d,d.documentElement.lang.startsWith('ar'));
   s.maquettePaint.onchange=()=>{
    if(s.selected!=='maquette')return;
    const value=s.maquettePaint.value;
    if(!value||root.TablohMaquetteWidget.paints.some(row=>row[0]===value))updateStyle('tones',value||null);
   };
   line.append(s.maquettePaint);
  }
  line.append(s.resetColour);
  if(s.api.defaults&&s.scope.theme==='masar')line.append(button(t('استعادة توزيع الاتجاه','Reset this orientation'),()=>{
   if(!guarded(s))return;
   const frame=s.api.defaults(s.scope);if(frame)apply(s,frame,{updateList:true,selected:s.slots.find(id=>!frame.hidden.includes(id))});
  }));
  styles.append(line);toolbar.append(styles);s.styles=styles;
 }
 toolbar.append(s.status);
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
 if(!apply(s,s.frame,{updateList:true,remember:false})){if(s===session)close();return false;}
 if(root.ResizeObserver){s.observer=new root.ResizeObserver(()=>geometry(s));s.observer.observe(api.stage);}
 s.timer=root.setInterval(()=>guarded(s),250);
 (layer.querySelector('[data-selected=true] button')||layer.querySelector('.theme-board-space-add'))?.focus({preventScroll:true});
 return true;
}
// A long press on an empty part of the launcher canvas is the same editor
// as the pencil. Don't intercept card controls, scrolling, or a second touch.
let hold=null;
function clearHold(){if(hold)root.clearTimeout(hold.timer);hold=null;}
d.addEventListener('pointerdown',e=>{
 if(hold){clearHold();return;}
 if(session||e.button!==0||e.pointerType!=='touch'||d.hidden||d.body.dataset.drivingSafety==='active')return;
 const adapter=adapters.get(d.body.dataset.runtime);
 if(!adapter||e.target!==adapter.stage)return;
 const trigger=d.querySelector('#unifiedStatusBar [data-chrome-action=edit]')||null;
 hold={id:e.pointerId,x:e.clientX,y:e.clientY,timer:root.setTimeout(()=>{
  hold=null;
  if(!d.hidden&&d.body.dataset.drivingSafety!=='active'&&!d.querySelector('dialog[open]'))open(trigger);
 },480)};
},{passive:true});
d.addEventListener('pointermove',e=>{if(hold&&hold.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)clearHold()},{passive:true});
for(const evt of ['pointerup','pointercancel','visibilitychange'])d.addEventListener(evt,clearHold);
root.addEventListener('scroll',clearHold,true);
d.addEventListener('keydown',e=>{if(session&&e.key==='Escape'&&!session.picker?.open){e.preventDefault();close();}});
d.addEventListener('visibilitychange',()=>{if(session)guarded(session);});
for(const ev of ['tabloh-speed-reading','tabloh-speed','tabloh-drive-navigation-summary','tabloh-trip-summary','resize'])
 root.addEventListener(ev,()=>{root.queueMicrotask(()=>{if(session)geometry(session);});});
d.addEventListener('tabloh-p7-appearance-changed',()=>{if(session)guarded(session);});
root.addEventListener('pagehide',()=>close({focus:false}));
root.TablohThemeBoard=Object.freeze({open,register,validSpaces,available:()=>!!adapters.get(d.body.dataset.runtime)?.begin(),close:()=>{if(!session)return false;close();return true;}});
})(globalThis);
