/* AutoHome keeps the original four grid items; only their visible content changes. */
(function(root){'use strict';
 const slots=['clock','navigation','media','vehicle'], choices=['original','maintenance','prayer','weather','parking','obd'];
 const key='3al-tabloh:autohome:cards:v1', oldParking='3al-tabloh:autohome:parking-card:v1';
 function normalize(value){
  const next={};for(const slot of slots){const pick=value?.[slot];next[slot]=choices.includes(pick)?pick:'original'}
  return next;
 }
 function themeDefaults(theme){
  return normalize(theme==='lounge'||theme==='studio'?{navigation:'weather',vehicle:'maintenance'}:null);
 }
 function startAllowed({speed,phase,guard,now=Date.now()}){
  return guard!=='active'&&!['guidance','waiting','rerouting'].includes(phase)&&!(speed?.kmh>2&&now-speed.at<15000);
 }
 if(typeof module==='object'&&module.exports)module.exports={normalize,startAllowed,themeDefaults};
 const doc=root.document;if(!doc)return;
 const registry=root.TablohAutoHomeCards||(root.TablohAutoHomeCards={});
 root.TablohAutoHomeCardLayout={enabled:true};
 doc.addEventListener('tabloh-cockpit-ready',()=>{
  if(doc.body.dataset.runtime!=='autohome')return;
  const stage=doc.querySelector('.auto-stage'),settings=doc.getElementById('driveLauncherPanel');
  if(!stage||!settings)return;
  const hosts={clock:stage.querySelector('.precision-home-clock'),navigation:stage.querySelector('.auto-nav'),media:stage.querySelector('.auto-media'),vehicle:stage.querySelector('.auto-vehicle')};
  const en=doc.documentElement.lang==='en',t=(ar,eng)=>en?eng:ar;
  const name={clock:t('الساعة','Clock'),navigation:t('الخريطة','Map'),media:t('الموسيقى','Music'),vehicle:t('المركبة','Vehicle')};
  const cardName={original:t('المحتوى الأصلي','Original card'),maintenance:t('الصيانة القادمة','Upcoming maintenance'),
   prayer:t('مواقيت الصلاة','Prayer times'),weather:t('طقس اليوم','Today’s weather'),parking:t('آخر ركنة','Last parking'),obd:t('التشخيص','Diagnostics')};
  const hint=(name,cls,text)=>{const node=doc.createElement(name);if(cls)node.className=cls;if(text)node.textContent=text;return node};
  const button=(label,cls)=>{const b=hint('button',cls,label);b.type='button';return b};
  const defaults=()=>themeDefaults(doc.body.dataset.proHomeLayout==='carmate'?'original':doc.body.dataset.cockpitTheme);
  let layout=defaults(),isDefault=true,draftDefault=false,phase='',speed=null,selected='clock',draft=null,press=null,suppress=null;
  let movingTimeout=0;
  try{
   const have=root.localStorage.getItem(key);
   if(have){const saved=JSON.parse(have);if(saved?.defaultLayout!==true){layout=normalize(saved);isDefault=false}}
   else if(root.localStorage.getItem(oldParking)==='yes'){layout=normalize({vehicle:'parking'});isDefault=false}
  }catch{}
  const mounted=new Map();
  function stop(slot){
   const previous=mounted.get(slot);
   if(previous){try{previous.cleanup?.()}catch{}previous.observer.disconnect();previous.layer.remove();
    for(const [node,original] of previous.children){
     if(original.hidden===null)node.removeAttribute('aria-hidden');else node.setAttribute('aria-hidden',original.hidden);
     node.inert=original.inert;
    }
    mounted.delete(slot);
   }
   const host=hosts[slot];if(host)host.classList.remove('autohome-slot-custom');
  }
  function visibleInPreset(slot){
   const preset=doc.body.dataset.proHomeLayout;
   if(slot==='navigation')return !preset||preset==='smart'||preset==='carmate';
   if(slot==='vehicle')return !['apps','minimal'].includes(preset);
   return true;
  }
  function apply(){
   for(const slot of slots){
    if(!visibleInPreset(slot)){stop(slot);continue;}
    const host=hosts[slot],kind=layout[slot],renderer=registry[kind],record=mounted.get(slot);
    if(!host||record?.kind===kind)continue;
    stop(slot);
    if(typeof renderer!=='function')continue;
    const layer=hint('article','autohome-card-replacement');
    layer.dataset.card=kind;layer.setAttribute('aria-label',cardName[kind]);
    const content=hint('article','autohome-card-content');layer.append(content);
    const children=new Map();
    const protect=()=>{for(const child of host.children){if(child===layer||children.has(child))continue;
     children.set(child,{hidden:child.getAttribute('aria-hidden'),inert:child.inert});
     child.setAttribute('aria-hidden','true');child.inert=true;
    }};
    host.classList.add('autohome-slot-custom');host.append(layer);protect();
    const observer=new MutationObserver(protect);observer.observe(host,{childList:true});
    mounted.set(slot,{layer,children,observer,kind});
    try{const cleanup=renderer(content);if(typeof cleanup==='function')mounted.get(slot).cleanup=cleanup}
    catch{stop(slot)}
   }
   doc.dispatchEvent(new Event('tabloh-autohome-card-layout-changed'));
  }
  for(const slot of slots)if(hosts[slot]){hosts[slot].classList.add('autohome-card-slot');hosts[slot].dataset.autohomeSlot=slot}
  apply();
  doc.addEventListener('tabloh-pro-home-layout-changed',()=>{if(isDefault)layout=defaults();apply()});
  doc.addEventListener('tabloh-cockpit-theme-changed',()=>{
   if(!isDefault)return;
   layout=defaults();apply();
   if(draft&&draftDefault){draft={...layout};redraw()}
  });

  const configure=button(t('تخصيص الكروت','Customize cards'),'autohome-card-config');
  const dialog=hint('dialog','precision-action-dialog autohome-card-editor');
  const headline=hint('h2','','');headline.id='autohome-card-editor-title';headline.textContent=configure.textContent;dialog.setAttribute('aria-labelledby',headline.id);
  const header=hint('header','cockpit-dialog-heading'),close=button(t('إغلاق','Close'),'precision-action-close');close.onclick=()=>dialog.close();header.append(headline,close);
  const summary=hint('p','autohome-editor-help',t('اختار مكان الكارت. المحتوى يتغيّر، لكن مكان الكارت ومساحته ثابتين.','Choose a slot. The content changes; the position and size stay the same.'));
  const preview=hint('div','autohome-slot-preview');preview.setAttribute('role','group');preview.setAttribute('aria-label',t('أماكن الكروت','Card slots'));
  const options=hint('fieldset','autohome-card-options');
  const legend=hint('legend','');options.append(legend);
  const status=hint('p','autohome-card-editor-status');status.setAttribute('role','status');
  const footer=hint('footer','autohome-card-editor-actions');
  const reset=button(t('استرجاع الافتراضي','Restore defaults'),'autohome-card-reset');
  const save=button(t('حفظ','Save'),'precision-pref-save');
  footer.append(reset,save);dialog.append(header,summary,preview,options,status,footer);settings.append(configure);doc.body.append(dialog);

  const safe=()=>startAllowed({speed,phase,guard:doc.body.dataset.drivingSafety});
  function redraw(){
   if(!draft)return;
   preview.replaceChildren();
   for(const slot of slots){if(!hosts[slot])continue;
    const b=button(name[slot],'autohome-slot-pick');b.dataset.slot=slot;
    b.append(hint('small','',draft[slot]==='original'?cardName.original:cardName[draft[slot]]));b.setAttribute('aria-pressed',String(slot===selected));
    b.onclick=()=>{selected=slot;redraw();preview.querySelector('[data-slot="'+slot+'"]')?.focus()};preview.append(b);
   }
   legend.textContent=t('اختار محتوى كارت ','Content for ')+name[selected];
   for(const child of [...options.children])if(child!==legend)child.remove();
   for(const kind of choices){if(kind!=='original'&&typeof registry[kind]!=='function')continue;
    const label=hint('label','autohome-card-choice'),radio=hint('input','');radio.type='radio';radio.name='autohome-card-kind';radio.value=kind;radio.checked=draft[selected]===kind;
    radio.onchange=()=>{if(radio.checked&&draft){draft[selected]=kind;draftDefault=false;}const text=preview.querySelector('[data-slot="'+selected+'"] small');if(text)text.textContent=cardName[kind]};
    label.append(radio,hint('span','',cardName[kind]));options.append(label);
   }
  }
  let focusFrom=null;
  function open(slot,from){
   if(!safe()||dialog.open||!hosts[slot])return false;
   selected=slot;focusFrom=from;draft={...layout};draftDefault=isDefault;status.textContent='';redraw();dialog.showModal();
   preview.querySelector('[data-slot="'+slot+'"]')?.focus();return true;
  }
  configure.onclick=()=>open(slots.find(s=>hosts[s]),configure);
  reset.onclick=()=>{if(!draft||!safe())return;draft=defaults();draftDefault=true;redraw();status.textContent=t('الترتيب الافتراضي جاهز. اضغط حفظ للتطبيق.','Default cards selected. Press Save to apply.')};
  save.onclick=()=>{
   if(!draft||!safe())return;
   const next=normalize(draft);
   try{root.localStorage.setItem(key,JSON.stringify(draftDefault?{defaultLayout:true}:next))}catch{status.textContent=t('تعذر حفظ الاختيارات.','The card choices could not be saved.');return}
   layout=next;isDefault=draftDefault;apply();dialog.close();
  };
  dialog.addEventListener('close',()=>{draft=null;if(focusFrom?.isConnected)focusFrom.focus({preventScroll:true});focusFrom=null});
  function safeChanged(){
   configure.disabled=!safe();
   if(!safe()){cancelPress();if(dialog.open)dialog.close()}
  }
  root.addEventListener('tabloh-speed',e=>{
   if(!Number.isFinite(e.detail?.kmh))return;
   speed={kmh:e.detail.kmh,at:Date.now()};root.clearTimeout(movingTimeout);
   if(speed.kmh>2)movingTimeout=root.setTimeout(safeChanged,15050);
   safeChanged();
  });
  root.addEventListener('tabloh-drive-navigation-summary',e=>{phase=e.detail?.phase||'';safeChanged()});
  const guard=new MutationObserver(safeChanged);guard.observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  safeChanged();

  function cancelPress(){if(press){root.clearTimeout(press.timer);press=null}}
  function longPressTarget(target,host){
   if(!target?.closest||!host.contains(target)||target.closest('input,select,textarea,.nav-compass,.navigation-tools,.auto-transport,.leaflet-container'))return false;
   if(target.closest('.autohome-maint-label'))return true;
   if(target.closest('button,a,[role=button]'))return false;
   return target===host||!!target.closest('h2,h3,header,.precision-media-metadata,.clock,.date,.autohome-card-replacement strong');
  }
  stage.addEventListener('pointerdown',e=>{
   cancelPress();if(!e.isPrimary||e.button!==0||!safe())return;
   const host=e.target.closest?.('[data-autohome-slot]');if(!host||!longPressTarget(e.target,host))return;
   press={id:e.pointerId,x:e.clientX,y:e.clientY,host,timer:root.setTimeout(()=>{
    if(!press||!safe())return;
    if(open(host.dataset.autohomeSlot,configure))suppress={host,until:Date.now()+1100};
    cancelPress();
   },850)};
  });
  doc.addEventListener('pointermove',e=>{if(press&&e.pointerId===press.id&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancelPress()},{passive:true});
  doc.addEventListener('pointerup',cancelPress,true);doc.addEventListener('pointercancel',cancelPress,true);
  stage.addEventListener('scroll',cancelPress,{passive:true});
  stage.addEventListener('contextmenu',e=>{const host=e.target.closest?.('[data-autohome-slot]');if((press||suppress)&&host&&longPressTarget(e.target,host))e.preventDefault()});
  doc.addEventListener('click',e=>{if(suppress&&Date.now()<suppress.until&&suppress.host.contains(e.target)){suppress=null;e.preventDefault();e.stopImmediatePropagation()}},true);
 });
})(globalThis);
