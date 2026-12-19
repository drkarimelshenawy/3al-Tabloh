/* Drive Mode layout editor: a detached draft, never a live dashboard preview. */
(function(root){
'use strict';
const d=root.document;
const modes=['legacy','navigation','digital','hybrid','obsidian','silver-light','titanium-metal','focus','on-the-road'],keys=['media','obd','trip','maintenance','prayer','weather'];
const names={
 legacy:['الواجهة الحالية','Original interface'],
 navigation:['ملاحة','Navigation'],digital:['رقمي','Digital'],hybrid:['متوازن','Hybrid'],focus:['تركيز','Focus'],
 obsidian:['أوبسيديان','Obsidian'],'silver-light':['سيلفر لايت','Silver Light'],'titanium-metal':['تيتانيوم','Titanium'],
 'on-the-road':['عَ الطريق','On the Road'],
 map:['الخريطة','Map'],speed:['عداد السرعة','Speedometer'],guide:['التوجيه','Guidance'],vehicle:['المركبة','Vehicle'],companion:['الكارت السريع','Quick card'],
 maintenance:['الصيانة','Maintenance'],prayer:['مواقيت الصلاة','Prayer times'],weather:['الطقس','Weather'],
 media:['الوسائط','Media'],obd:['بيانات OBD','OBD data'],trip:['الرحلة','Trip'],
 compact:['صغير','Compact'],medium:['متوسط','Medium'],wide:['عريض','Wide'],
 start:['البداية','Start'],end:['النهاية','End'],auto:['تلقائي','Auto']
};
function copy(state){
 const layout=modes.includes(state?.layout)?state.layout:'legacy';
 const allowed=['focus','legacy','on-the-road'].includes(layout)?[]:layout==='navigation'?keys.filter(key=>key!=='obd'):keys;
 const order=[...new Set([...(Array.isArray(state?.order)?state.order:[]),...allowed].filter(key=>allowed.includes(key)))];
 return {layout,cards:{...state?.cards},order,
  sizes:{...state?.sizes},slots:{...state?.slots},colors:{...state?.colors},emphasis:state?.emphasis??null,vehicle:state?.vehicle?{...state.vehicle}:null,side:state?.side==='end'?'end':'start',gauge:state?.gauge??null};
}
function resizeStep(value,delta,options){
 const index=Math.max(0,options.indexOf(value));
 return options[Math.max(0,Math.min(options.length-1,index+Math.round(delta)))];
}
function move(order,key,amount){
 const next=order.slice(),a=next.indexOf(key),b=a+amount;
 if(a>=0&&b>=0&&b<next.length)[next[a],next[b]]=[next[b],next[a]];
 return next;
}
if(typeof module==='object'&&module.exports)module.exports={copy,move,resizeStep};
if(!d)return;
const t=(ar,en)=>d.documentElement.lang==='en'?en:ar;
const label=id=>t(...(names[id]||[id,id]));
const engine=()=>root.TablohCockpitLayout;
const appearance=()=>root.TablohCockpitAppearance;
const element=(tag,cls,text)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const button=(style,text,press)=>{const n=element('button',style,text);n.type='button';n.onclick=press;return n};
const permitted=()=>!d.hidden&&d.body.dataset.runtime==='drive'&&d.body.dataset.drivingSafety!=='active'&&engine()?.canEditBoard?.()===true;
const parked=()=>t('التخصيص متاح والعربية واقفة، بعد تأكيد إشارة السرعة.','Customization is available once a fresh speed reading confirms the vehicle is stopped.');
let gaugeEdited=false,frameDrafts={},selectedCard=null;
let dialog,trigger,notice,preview,editable,save,heading,draft,frame='landscape',checkTimer,gaugeView,orientationButtons;
let feedback,feedbackTimer;
function clearFeedback(){
 if(feedbackTimer!=null)root.clearTimeout(feedbackTimer);
 feedbackTimer=null;
 if(feedback)feedback.textContent='';
}
function explain(message){
 if(!d.body)return;
 clearFeedback();
 if(!feedback){
  feedback=element('p','pro-layout-feedback');
  feedback.setAttribute('role','status');feedback.setAttribute('aria-atomic','true');
  d.body.append(feedback);
 }
 feedback.textContent=message;
 feedbackTimer=root.setTimeout(clearFeedback,2600);
}
function picker(title, options, current, handler, focusId){
 const node=element('label','pro-layout-picker',title),select=element('select');
 for(const [value,text] of options){const option=element('option','',text);option.value=value;select.append(option)}
 if(focusId)select.dataset.proLayoutFocus=focusId;
 select.value=current;select.onchange=()=>{if(!permitted()){close();return}handler(select.value)};
 node.append(select);return node;
}
function colorEditor(key){
 const holder=element('div','pro-layout-color-options'),labelNode=element('label','pro-layout-picker',t('لون الكارت','Card color')),input=element('input');
 input.type='color';input.value=draft.colors[key]||'#8094a8';input.dataset.proLayoutFocus=key+'-color';
 input.onchange=()=>switchBy(()=>{if(/^#[0-9a-f]{6}$/i.test(input.value))draft.colors[key]=input.value});
 const reset=button('',t('لون الثيم','Use theme color'),()=>switchBy(()=>{delete draft.colors[key]}));
 reset.dataset.proLayoutFocus=key+'-color-reset';reset.disabled=!draft.colors[key];
 labelNode.append(input);holder.append(labelNode,reset);return holder;
}
function tintTile(node,key){
 const color=draft.colors[key];
 if(color){node.setAttribute('data-custom-card-tone','');node.style?.setProperty('--custom-card-tone',color)}
}
function switchBy(action){
 if(!permitted()){close();return}
 action();draw();
}
function close(){if(dialog?.open)dialog.close()}
function reset(){
 switchBy(()=>{
  draft=copy(engine().preset(draft.layout));gaugeEdited=false;
 });
 if(dialog?.open)notice.textContent=t('اترجع ترتيب النمط الافتراضي في المعاينة. احفظ لو عايز تطبّقه.','Preset defaults are in the preview. Save to apply.');
}
function makeDialog(){
 if(dialog)return;
 dialog=element('dialog','pro-layout-editor');
 dialog.id='pro-drive-layout-editor';dialog.setAttribute('aria-labelledby','pro-drive-layout-title');
 const header=element('header','pro-layout-head'),copyBox=element('div');
 heading=element('h2','','');heading.id='pro-drive-layout-title';heading.tabIndex=-1;
 copyBox.append(heading,element('p','',t('اختار الاتجاه وعدّل الحجم واللون والمكان. الخريطة والتوجيه ليهم حدود ثابتة عشان يفضلوا واضحين.','Choose an orientation, then edit card size, color and position. Map and guidance have protected limits.')));
 const dismiss=button('pro-layout-cross','×',close);dismiss.setAttribute('aria-label',t('إغلاق','Close'));
 header.append(copyBox,dismiss);
 const body=element('div','pro-layout-body'),aside=element('section','pro-layout-preview-pane'),section=element('section','pro-layout-form');
 const tabs=element('div','pro-layout-orientation');tabs.setAttribute('role','group');tabs.setAttribute('aria-label',t('اتجاه المعاينة','Preview orientation'));
 orientationButtons=['portrait','landscape'].map(key=>{
  const b=button('',key==='portrait'?t('رأسي','Portrait'):t('أفقي','Landscape'),()=>switchBy(()=>{if(frame===key)return;frameDrafts[frame]=copy(draft);const id=draft.layout,gauge=draft.gauge;frame=key;draft=copy(frameDrafts[frame]?.layout===id?frameDrafts[frame]:engine().getState(id,frame));if(gaugeEdited)draft.gauge=gauge}));
  b.value=key;tabs.append(b);return b;
 });
 preview=element('div','pro-layout-preview');
 preview.setAttribute('aria-label',t('معاينة توزيع الكروت','Card layout preview'));preview.setAttribute('role','group');
 aside.append(element('h3','',t('المعاينة','Preview')),tabs,preview,element('small','',t('اسحب زاوية الكارت لتغيير حجمه. المعاينة مش خريطة أو سرعة حية.','Drag a card corner to resize. This is not a live map or speed reading.')));
 editable=element('div','pro-layout-fields');section.append(editable);
 body.append(aside,section);
 notice=element('p','pro-layout-status');notice.setAttribute('role','status');
 const footer=element('footer','pro-layout-footer');
 save=button('pro-layout-save',t('حفظ كل التعديلات','Save all changes'),()=>{
  if(!permitted()){close();return}
  const sameLayout=Object.fromEntries(Object.entries({...frameDrafts,[frame]:copy(draft)}).filter(([,state])=>state.layout===draft.layout));
   if(!engine().updateOrientations(sameLayout,frame,gaugeEdited)){notice.textContent=t('الترتيب ما اتحفظش. جرّب تاني والعربية واقفة.','Layout was not saved. Try again while stopped.');return}
  explain(t('ترتيب شاشة القيادة اتحفظ.','Drive layout saved.'));
  close();
 });
 footer.append(button('',t('استعادة الافتراضي','Restore default'),reset),button('',t('إلغاء','Cancel'),close),save);
 dialog.append(header,body,notice,footer);d.body.append(dialog);
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  root.clearInterval(checkTimer);checkTimer=null;gaugeView?.destroy?.();gaugeView=null;draft=null;preview.replaceChildren();editable.replaceChildren();
  if(trigger?.isConnected&&trigger.getClientRects().length)trigger.focus({preventScroll:true});
  trigger=null;
 });
}
function resizeHandle(tile,key,values,apply,primary=false){
 const grip=button('card-resize-grip','↘',()=>{});
 grip.dataset.driveCardResize=key;
 grip.setAttribute('aria-label',t('تغيير حجم: ','Resize: ')+label(key));
 grip.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown');
 grip.title=t('اسحب لتغيير الحجم، أو استخدم الأسهم','Drag to resize, or use the arrows');
 let drag=null;
 const current=()=>primary?(draft?.emphasis||''):key==='vehicle'?(draft?.vehicle?.size||'medium'):(draft?.sizes[key]||'medium');
 const painted=value=>{if(primary)preview.dataset.emphasis=value||'';else tile.dataset.size=value;};
 const refocus=()=>preview.querySelector('[data-drive-card-resize="'+key+'"]')?.focus({preventScroll:true});
 function change(value){if(!permitted()||!draft)return;apply(value);draw();refocus()}
 grip.onpointerdown=e=>{
  if(e.button!==0||!permitted()||!draft)return;
  e.preventDefault();e.stopPropagation();grip.setPointerCapture(e.pointerId);
  const rect=tile.getBoundingClientRect(), shell=preview.getBoundingClientRect();
  const direction=primary&&frame==='landscape'?(rect.left<shell.left+shell.width/2?1:-1):
   (root.getComputedStyle(tile).direction==='rtl'?-1:1);
  const useY=primary&&(frame==='portrait'||draft.layout==='digital'||draft.layout==='focus');
  drag={id:e.pointerId,from:current(),next:current(),draft,x:e.clientX,y:e.clientY,direction,useY};
  grip.setAttribute('data-dragging','');
 };
 grip.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id||drag.draft!==draft||!permitted())return;
  const delta=drag.useY?e.clientY-drag.y:(e.clientX-drag.x)*drag.direction;
  drag.next=resizeStep(drag.from,delta/30,values);painted(drag.next);
 };
 function end(e,cancel){
  if(!drag||e.pointerId!==drag.id)return;
  const state=drag;drag=null;grip.removeAttribute('data-dragging');
  if(state.draft!==draft||!permitted())return;
  if(cancel){painted(state.from);return}
  change(state.next);
 }
 grip.onpointerup=e=>end(e,false);grip.onpointercancel=e=>end(e,true);grip.onlostpointercapture=e=>end(e,true);
 grip.onkeydown=e=>{
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
  if(!step||!permitted()||!draft)return;
  e.preventDefault();change(resizeStep(current(),step,values));
 };
 grip.onclick=e=>{e?.stopPropagation?.();e?.preventDefault?.();};
 tile.append(grip);
}
function draw(){
 if(!dialog||!draft)return;
 const focused=d.activeElement?.dataset.proLayoutFocus;
 notice.textContent='';
 const sliders=engine().capabilities||{};
 editable.replaceChildren(picker(t('شكل الشاشة الأساسي','Base layout'),modes.map(id=>[id,label(id)]),draft.layout,id=>{
  const saved=engine().getState(id,frame);
  draft=copy(saved?.layout===id?saved:engine().preset(id));gaugeEdited=false;draw();
 },'pattern'));
 const gauges=appearance()?.driveGaugeOptions?.();
 const R=root.TablohAppearanceRuntime,active=R?.current('drive')?.appearance;
 const activeGauge=!gaugeEdited&&active?.layout===draft.layout?(active.gauge==='theme'?'theme':R.gauge(active)):null;
 if(draft.layout!=='on-the-road'&&gauges?.length){
  editable.append(picker(t('شكل عداد السرعة','Speedometer style'),
   [['',t('احتفظ باختيار المظهر','Keep appearance setting')],...gauges.map(([id,ar,en])=>[id,t(ar,en)])],
   activeGauge||draft.gauge||'',id=>{draft.gauge=id||null;gaugeEdited=true;draw()},'gauge'));
 }
 if(['navigation','hybrid','obsidian','silver-light','titanium-metal','on-the-road'].includes(draft.layout))editable.append(picker((draft.layout==='titanium-metal'?t('ترتيب كروت الشريط في الأفقي','Landscape rail order'):t('جانب الخريطة في الأفقي','Map side in landscape')),['start','end'].map(id=>[id,label(id)]),draft.side,side=>{draft.side=side;draw()},'side'));
 if(['navigation','hybrid','obsidian','silver-light','titanium-metal','on-the-road'].includes(draft.layout))editable.append(picker(t('المساحة الأساسية','Primary card space'),
  [['',t('حسب التصميم','Theme default')],['map',t('خريطة أكبر','Larger map')],['speed',draft.layout==='on-the-road'?t('كارت جانبي أكبر','Larger companion card'):t('مساحة أكبر للسرعة','Larger speed area')]],draft.emphasis||'',id=>{draft.emphasis=id||null;draw()},'primary-space'));
 const primary=element('fieldset','pro-layout-card-list');
 primary.append(element('legend','',t('الكروت الأساسية','Primary cards')));
 const primaryIds=draft.layout==='on-the-road'?['navigation','speed','companion']:['navigation','hybrid','obsidian','silver-light','titanium-metal'].includes(draft.layout)?['navigation','speed']:['digital','focus'].includes(draft.layout)?['speed']:[];
 for(const id of primaryIds){
  const row=element('section','pro-layout-card-row');
  row.append(element('strong','',label(id==='navigation'?'map':id)),colorEditor(id));primary.append(row);
 }
 if(primaryIds.length)editable.append(primary);
 const cards=element('fieldset','pro-layout-card-list');
 cards.append(element('legend','',t('الكروت الاختيارية','Optional cards')));
 for(const [index,key] of draft.order.entries()){
  const row=element('section','pro-layout-card-row'),check=element('input'),toggle=element('label','pro-layout-card-toggle',label(key));
  check.type='checkbox';check.checked=draft.cards[key]===true;check.dataset.proLayoutFocus=key+'-toggle';
  check.onchange=()=>switchBy(()=>{draft.cards[key]=check.checked});
  toggle.prepend(check);row.append(toggle);row.dataset.driveCardControls=key;
  if(check.checked){
   const actions=element('div','pro-layout-card-options');
   const sizes=sliders.sizes?.[key]||['compact','medium','wide'],slots=sliders.slots?.[key]||['auto','start','end'];
   const size=picker(t('الحجم','Size'),sizes.map(id=>[id,label(id)]),draft.sizes[key]||'medium',id=>{draft.sizes[key]=id;draw()});
   const slot=picker(t('الموضع','Position'),slots.map(id=>[id,label(id)]),draft.slots[key]||'auto',id=>{draft.slots[key]=id;draw()});
   size.lastElementChild.dataset.proLayoutFocus=key+'-size';slot.lastElementChild.dataset.proLayoutFocus=key+'-slot';
   const up=button('', '↑',()=>switchBy(()=>{draft.order=move(draft.order,key,-1)}));
   const down=button('', '↓',()=>switchBy(()=>{draft.order=move(draft.order,key,1)}));
   up.setAttribute('aria-label',t('قدّم '+label(key),'Move '+label(key)+' earlier'));
   down.setAttribute('aria-label',t('أخّر '+label(key),'Move '+label(key)+' later'));
   up.disabled=index===0;down.disabled=index===draft.order.length-1;
   up.dataset.proLayoutFocus=key+'-up';down.dataset.proLayoutFocus=key+'-down';
   actions.append(size,slot,up,down);row.append(actions,colorEditor(key));
  }
  cards.append(row);
 }
 if(['hybrid','digital'].includes(draft.layout)&&draft.cards.trip){
  const row=element('section','pro-layout-card-row'),options=element('div','pro-layout-card-options');
  const update=(key,value)=>{draft.vehicle={size:draft.vehicle?.size||'medium',slot:draft.vehicle?.slot||'auto',[key]:value};draw()};
  options.append(picker(t('الحجم','Size'),['compact','medium','wide'].map(id=>[id,label(id)]),draft.vehicle?.size||'medium',v=>update('size',v),'vehicle-size'),
   picker(t('الموضع','Position'),['auto','start','end'].map(id=>[id,label(id)]),draft.vehicle?.slot||'auto',v=>update('slot',v),'vehicle-slot'));
  row.append(element('strong','',label('vehicle')),options,colorEditor('vehicle'));cards.append(row);
 }
 if(draft.layout==='on-the-road')editable.append(element('p','',t('الخريطة بتفضل ظاهرة؛ افتح الكارت من شريط الاختصارات بعد الحفظ.','The map stays visible. After saving, open a card from the shortcut rail.')));
 else editable.append(cards);
 if(focused){
  const replacement=[...editable.querySelectorAll('[data-pro-layout-focus]')].find(node=>node.dataset.proLayoutFocus===focused);
  if(replacement&&!replacement.disabled)replacement.focus({preventScroll:true});
  else if(replacement)editable.querySelector('[data-pro-layout-focus="'+focused.split('-')[0]+'-toggle"]')?.focus({preventScroll:true});
 }
 for(const b of orientationButtons)b.setAttribute('aria-pressed',String(b.value===frame));
 preview.dataset.frame=frame;preview.dataset.layout=draft.layout;preview.dataset.side=draft.side;preview.dataset.emphasis=draft.emphasis||'';
 gaugeView?.destroy?.();gaugeView=null;preview.replaceChildren();
 const critical=(key,sample)=>{const n=element('div','pro-layout-tile pro-layout-tile-'+key);tintTile(n,key==='map'?'navigation':key);n.append(element('small','',label(key)));if(sample)n.append(element('strong','',sample));return n};
 const slots=element('div','pro-layout-preview-critical');
 const map=critical('map'),speed=critical('speed'),guide=critical('guide',t('↱  ٢٥٠ م','↱  250 m'));
 const gaugeSample=element('div','pro-layout-gauge-sample');speed.append(gaugeSample);
 gaugeView=appearance()?.previewDriveGauge?.(activeGauge??draft.gauge,gaugeSample);
 if(!gaugeView){gaugeSample.append(element('strong','','80'),element('small','','km/h'))}
 if(['hybrid','navigation','obsidian','on-the-road'].includes(draft.layout)){
  resizeHandle(map,'map',['speed','','map'],id=>{draft.emphasis=id||null},true);
  if(draft.layout!=='on-the-road')resizeHandle(speed,'speed',['map','','speed'],id=>{draft.emphasis=id||null},true);
 }
 if(draft.layout==='digital'||draft.layout==='focus')slots.append(speed,guide);
 else slots.append(map,speed,guide);
 if(draft.layout==='on-the-road'){
  const quick=critical('companion');
  resizeHandle(quick,'companion',['map','','speed'],id=>{draft.emphasis=id||null},true);
  slots.append(quick);
 }
 preview.append(slots);
 const optionals=element('div','pro-layout-preview-options');
 for(const key of draft.order.filter(key=>draft.cards[key]===true)){
  const card=critical(key);
   const selectCard=button('card-select-overlay',t('تعديل: ','Edit: ')+label(key),()=>{selectedCard=key;editable.querySelector('[data-drive-card-controls="'+key+'"]')?.scrollIntoView({block:'nearest'});editable.querySelector('[data-pro-layout-focus="'+key+'-size"]')?.focus({preventScroll:true});});
   selectCard.setAttribute('aria-pressed',String(selectedCard===key));card.append(selectCard);
   const grip=button('card-resize-grip drive-card-move','↔',()=>{});grip.setAttribute('aria-label',t('اسحب لتبديل: ','Drag to swap: ')+label(key));
   let moving=null;
   grip.onpointerdown=e=>{if(e.button!==0||!permitted())return;e.preventDefault();grip.setPointerCapture(e.pointerId);moving=e.pointerId;};
   const target=e=>d.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drive-swap-key]');
   const clear=()=>preview.querySelector('[data-card-drop-target]')?.removeAttribute('data-card-drop-target');
   grip.onpointermove=e=>{if(moving!==e.pointerId||!permitted())return;clear();const hit=target(e);if(hit&&hit!==card)hit.setAttribute('data-card-drop-target','');};
   grip.onpointerup=e=>{if(moving!==e.pointerId)return;moving=null;clear();const other=target(e)?.dataset.driveSwapKey;if(!other||other===key||!permitted())return;
    const a=draft.order.indexOf(key),b=draft.order.indexOf(other);if(a<0||b<0)return;
    [draft.order[a],draft.order[b]]=[draft.order[b],draft.order[a]];
    const x=draft.slots[key]||'auto',y=draft.slots[other]||'auto';draft.slots[key]=y;draft.slots[other]=x;draw();
   };
   grip.onpointercancel=grip.onlostpointercapture=()=>{moving=null;clear();};
   card.append(grip);card.dataset.driveSwapKey=key;card.dataset.size=draft.sizes[key]||'medium';card.dataset.slot=draft.slots[key]||'auto';resizeHandle(card,key,['compact','medium','wide'],id=>{draft.sizes[key]=id});optionals.append(card);
 }
 if(['hybrid','digital'].includes(draft.layout)&&draft.cards.trip){const tile=critical('vehicle');tile.dataset.size=draft.vehicle?.size||'medium';tile.dataset.slot=draft.vehicle?.slot||'auto';resizeHandle(tile,'vehicle',['compact','medium','wide'],id=>{draft.vehicle={size:id,slot:draft.vehicle?.slot||'auto'}});optionals.append(tile)}
 preview.append(optionals);
}
function safeWhileOpen(){
 if(!dialog?.open||permitted())return;
 explain(parked());close();
}
function open(origin=d.activeElement){
 if(!permitted()){explain(parked());return false}
 makeDialog();if(dialog.open)return true;
 trigger=origin;gaugeEdited=false;frameDrafts={};selectedCard=null;
 frame=root.matchMedia?.('(orientation: portrait)').matches?'portrait':'landscape';
 draft=copy(engine().getState(undefined,frame));
 heading.textContent=t('ترتيب شاشة القيادة','Drive layout');
 draw();dialog.showModal();heading.focus({preventScroll:true});
 checkTimer=root.setInterval(safeWhileOpen,500);
 return true;
}
root.TablohProLayoutEditor=Object.freeze({open});
root.addEventListener('tabloh-speed',safeWhileOpen);
root.addEventListener('tabloh-speed-reading',safeWhileOpen);
root.addEventListener('tabloh-trip-summary',safeWhileOpen);
root.addEventListener('tabloh-drive-navigation-summary',safeWhileOpen);
root.addEventListener('pagehide',()=>{clearFeedback();close()});
d.addEventListener('visibilitychange',safeWhileOpen);
d.addEventListener('tabloh-pro-layout-editability',safeWhileOpen);
})(typeof globalThis!=='undefined'?globalThis:this);
