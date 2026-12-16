/* In-place Design Studio. The cockpit remains mounted behind a modal. */
(function(root){
 'use strict';
 const doc=root.document;
 let close=()=>false,clearSearch=()=>{};
 root.TablohLiveDesign={close:()=>close(),clearSearch:()=>clearSearch(),install};
 function install({mode,panel,rail,shell,sections,select,index,t,icon,el}){
  const drive=mode==='drive',studio=root.TablohDesignStudio,runtime=root.TablohAppearanceRuntime;
  if(!studio||!runtime?.beginPreview)return;
  const visual=sections.get('visual').body;
  // Preserve classic handlers and focus management on the original nodes.
  const advanced=sections.get('theme').body;
  queueMicrotask(()=>{
   const sets=[
    [t('التصميمات الكلاسيكية','Classic designs'),'.cockpit-theme-choices,.cockpit-gauge-options'],
    [t('النهار والليل تلقائيًا','Automatic day and night'),'.cockpit-adaptive-appearance']
   ];
   for(const [title,selector] of sets){
    const nodes=[...advanced.children].filter(n=>n.matches(selector));
    if(!nodes.length)continue;
    const part=el('details','live-advanced');
    part.append(el('summary','',title),...nodes);advanced.append(part)
   }
  });
  const button=(label,fn,cls='')=>{const b=el('button',cls,label);b.onclick=fn;return b};
  const msg=el('p','live-message');msg.setAttribute('role','status');
  const heading=el('strong'),lead=button('',()=>open('theme'),'live-launch');
  const dial=el('span','live-emblem');dial.setAttribute('aria-hidden','true');
  const copy=el('span');
  copy.append(el('small','',drive?t('سمات Drive Mode','Drive Mode themes'):t('سمات AutoHome','AutoHome themes')),heading);
  lead.append(dial,copy,icon('theme'));
  const shortcut=el('div','live-shortcuts');
  visual.append(lead,shortcut,msg);
  const labels={
   theme:t('الثيم','Theme'),layout:t('التوزيع','Layout'),display:t('الإضاءة','Display'),
   gauge:t('العداد','Gauge'),clock:t('الساعة','Clock'),variant:t('اللون','Accent'),
   background:t('الخلفية','Wallpaper'),performance:t('الأداء','Performance'),
   reducedMotion:t('تقليل الحركة','Reduce motion'),date:t('التاريخ','Date'),
   seconds:t('الثواني','Seconds'),clockFormat:t('تنسيق الوقت','Time format'),
   digits:t('الأرقام','Digits'),wallDim:t('تعتيم الخلفية','Dimming')
  };
  const options={theme:studio.featured,layout:studio.layouts[mode],display:studio.modes,
   [drive?'gauge':'clock']:drive?studio.gauges:studio.clocks,
   variant:['default',...Object.keys(studio.variants)],background:studio.backgrounds.filter(x=>x!=='personal'),
   wallDim:[0,15,35,50,65,85],performance:studio.performance,reducedMotion:[false,true]};
  if(!drive)Object.assign(options,{date:[false,true],seconds:[false,true],clockFormat:['12','24'],digits:['western','arabic']});
  const names={carmate:'كار ميت',automatic:'حسب النظام',light:'نهاري','dark-blue':'ليلي',amoled:'أسود',original:'الأصلي',classic:'كلاسيكي',smart:'ذكي',apps:'التطبيقات',minimal:'بسيط',legacy:'الأصلي',navigation:'ملاحة',digital:'رقمي',hybrid:'متوازن',focus:'تركيز',theme:'حسب الثيم',ring:'حلقي',analog:'عقارب',linear:'خطي',motorcycle:'دراجة',dual:'مزدوج',hud:'عرض أمامي','luxury-analog':'فاخر','retro-analog':'كلاسيكي',large:'كبير',luxury:'فاخر',sport:'رياضي',retro:'كلاسيكي',future:'مستقبلي',vehicle:'المركبة',none:'بدون',gradient:'تدرّج',road:'الطريق',solid:'موحّد',carbon:'كربون',horizon:'الأفق',mountain:'جبال',grid:'المدينة',ambient:'موجات',default:'تلقائي',ocean:'محيطي',emerald:'زمردي',titanium:'تيتانيوم',amber:'كهرماني',red:'أحمر',graphite:'جرافيت',sand:'رملي',high:'جودة عالية',balanced:'متوازن',performance:'خفيف',true:'تشغيل',false:'إيقاف',arabic:'١٢٣',western:'123'};
  const name=(k,v)=>k==='gauge'&&Object.hasOwn(studio.speedometerNames,v)?studio.speedometerNames[v][t(0,1)]:k==='theme'?studio.themes[v][t('ar','en')].replace(/^(كار ميت|CarMate)\s*[—·-]\s*/i,''):k==='wallDim'?v+'%':t(names[v]||String(v),v===true?'On':v===false?'Off':String(v).replace(/-/g,' '));
  shortcut.append(button(t('ع التابلوه الأصلي','Original Tabloh'),()=>{
   if(!allowed()){msg.textContent=t('غيّر المظهر بعد التوقف.','Change appearance when parked.');return}
   const ok=drive?root.TablohCockpitLayout?.update?.({layout:'legacy'})===true:root.TablohProHomeAppearance?.select?.('original')===true;
   if(ok){runtime.deactivate(mode);doc.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:mode}}));msg.textContent=t('تم الرجوع للتصميم الأصلي.','Original design restored.');sync()}else msg.textContent=t('تعذر استعادة التصميم الأصلي.','Unable to restore original design.')
  },'live-original'));
  shortcut.append(button(drive?t('استوديو Drive Mode','Drive Mode Studio'):t('استوديو AutoHome','AutoHome Studio'),()=>{if(allowed())root.location.assign('../design-studio/index.html?surface='+mode);else msg.textContent=t('بعد التوقف','When parked')},'live-studio'));
  const groups=['layout',drive?'gauge':'clock','background','display'];
  for(const k of groups)shortcut.append(button(labels[k],()=>open(k)));
  function sync(){
   const p=runtime.current(mode)?.appearance;
   heading.textContent=p?name('theme',p.theme):t('صمّم شاشتك','Design your screen');
   lead.style.setProperty('--tint',runtime.current(mode)?.tokens.accent||'#80e7dd')
  }
  sync();doc.addEventListener('tabloh-p7-appearance-changed',sync);
  const search=el('input','live-search');search.type='search';
  search.placeholder=t('ابحث في الإعدادات','Search settings');search.setAttribute('aria-label',search.placeholder);
  const empty=el('p','live-empty',t('مفيش نتائج','No matches'));
  rail.prepend(search);rail.append(empty);
  const normalize=s=>s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065f]/g,'').trim();
  const aliases={visual:Object.values(labels).join(' ')+' design studio',vehicle:'garage سيارة عربية',speed:'gps obd',theme:'theme ثيمات',safety:'safety أمان'};
  function filter(){
   const q=normalize(search.value);let first;
   for(const [key,{item,body}] of sections){
    const match=!q||normalize([item.textContent,body.textContent,aliases[key]].join(' ')).includes(q);
    item.hidden=!match;if(match&&!first)first=key
   }
   empty.hidden=!!first;shell.classList.toggle('no-match',!first);
   if(first)select(first,false,false)
  }
  search.oninput=filter;empty.hidden=true;
  search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();rail.querySelector('[data-settings-section]:not([hidden])')?.click()}};
  clearSearch=()=>{if(search.value){search.value='';filter()}};
  const dialog=el('dialog');dialog.id='live-design';
  const surface=drive?'Drive Mode':'AutoHome';
  dialog.setAttribute('aria-label',surface+' · Design Studio');
  const controls=el('div','live-console'),nav=el('div','live-nav'),list=el('div','live-list');
  const category=el('select','live-category');
  category.setAttribute('aria-label',t('كل خيارات التصميم','All design tools'));
  for(const k of Object.keys(options)){const o=el('option','',labels[k]);o.value=k;category.append(o)}
  category.onchange=()=>tab(category.value);
  const title=el('strong'),note=el('span','live-note');note.setAttribute('role','status');
  const footer=el('div','live-footer'),bar=el('div','live-bar');
  const compare=button(t('قبل','Before'),()=>{
   if(!guard())return;
   comparing=!comparing;preview()
  });
  const save=button(t('تطبيق','Apply'),()=>{
   if(!guard())return;
   try{
    if(!tx.commit(draft))return;
    tx=null;finish(false);msg.textContent=t('تم التطبيق والحفظ في الاستوديو','Applied and saved to Studio')
   }catch(err){
    note.textContent=err.message==='profile-conflict'?t('تغيّر التصميم المحفوظ. ألغِ وأعد الفتح.','Design changed. Cancel and reopen.'):t('تعذّر الحفظ','Save failed')
   }
  },'live-save');
  const cancel=button(t('إلغاء','Cancel'),()=>finish(true));
  const load=button(t('المحفوظ','Saved'),()=>{if(guard()&&tx.saved){draft=tx.saved;archive=!studio.featured.includes(draft.theme);comparing=false;preview();choices()}});
  bar.append(title,category,load);footer.append(cancel,compare,save);
  const expand=button(t('ملء الشاشة','Full screen'),()=>full(!dialog.hasAttribute('data-full')),'live-expand');
  const tools=el('div','live-tools');tools.append(note,expand);
  const scale=el('div','live-ruler');scale.setAttribute('aria-hidden','true');
  controls.append(bar,nav,list,footer);dialog.append(controls,tools,scale);doc.body.append(dialog);
  function full(enabled){
   dialog.toggleAttribute('data-full',enabled);
   doc.body.toggleAttribute('data-live-full',enabled);
   expand.textContent=enabled?t('تعديل','Edit'):t('ملء الشاشة','Full screen');
   expand.setAttribute('aria-expanded',String(enabled));
   if(!enabled)size()
  }
  let tx=null,draft,field,comparing=false,archive=false,observer,timer;
  const allowed=()=>!doc.hidden&&doc.body.dataset.drivingSafety!=='active'&&
   (drive?root.TablohCockpitLayout:root.TablohProHomeAppearance)?.canEdit?.()===true;
  const refresh=()=>doc.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:mode}}));
  function guard(){
   if(tx&&allowed())return true;
   if(tx)finish(false,true);
   return false
  }
  function finish(restore,unsafe=false){
   clearInterval(timer);observer?.disconnect();
   const session=tx;tx=null;session?.cancel();
   full(false);doc.body.removeAttribute('data-live-design');
   doc.body.style.removeProperty('--live-scale');
   dialog.close();
   if(restore&&!unsafe&&allowed()){panel.open=true;select('visual',true,false);lead.focus({preventScroll:true})}
  }
  close=()=>{if(!dialog.open)return false;if(dialog.hasAttribute('data-full'))full(false);else finish(true);return true};
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.onclose=()=>{if(tx&&!dialog.open)finish(false)};
  function size(){
   if(!dialog.open)return;
   if(dialog.hasAttribute('data-full'))return;
   const vertical=innerWidth<=innerHeight;
   const rect=controls.getBoundingClientRect();
   dialog.style.setProperty('--console-size',(vertical?rect.height:rect.width)+'px');
   const ratio=vertical?1-rect.height/innerHeight:1-rect.width/innerWidth;
   doc.body.style.setProperty('--live-scale',String(Math.max(.15,ratio-(vertical?.055:.035))))
  }
  root.addEventListener('resize',size);
  function preview(){
   if(!guard())return;
   const p=comparing?tx.original:draft;
   tx.show(p);compare.textContent=comparing?t('بعد','After'):t('قبل','Before');
   compare.setAttribute('aria-pressed',String(comparing));save.disabled=comparing;
   title.textContent=drive?'Drive':'AutoHome';
   note.textContent=comparing?t('المظهر الحالي','Current'):t('معاينة','Preview')+' · '+name('theme',draft.theme)+' / '+name('layout',draft.layout);
   dialog.style.setProperty('--tone',p?studio.resolve({...p,display:'dark-blue'},true).accent:'#94ebdb')
  }
  function position(){
   const values=field==='theme'&&archive?Object.keys(studio.themes):options[field];
   const value=values.indexOf(draft[field]);
   scale.style.setProperty('--progress',Math.max(0,value)*100/(values.length-1)+'%')
  }
  function choices(){
   list.replaceChildren();
   const values=field==='theme'&&archive?Object.keys(studio.themes):options[field];
   for(const value of values){
    const item=button(name(field,value),()=>{
     if(!guard())return;
     const composed=field==='theme'?studio.composition?.(mode,value):null;draft=studio.normalize({...draft,[field]:value,...(composed?{variant:'default',...composed}:{})});comparing=false;preview();
     position();for(const n of list.querySelectorAll('[data-value]'))n.setAttribute('aria-pressed',String(n===item))
    });
    if(field==='theme'&&root.TablohSignatureDials?.designs.includes(value))item.dataset.scenery=value;
    item.dataset.value=String(value);item.setAttribute('aria-pressed',String(draft[field]===value));
    if(field==='theme'||field==='variant'){
     const mark=el('i');mark.style.background=field==='theme'?studio.themes[value].accent:studio.variants[value]||'currentColor';item.prepend(mark)
    }
    list.append(item)
   }
   if(field==='theme')list.append(button(archive?t('المختارة','Featured'):t('كل الثيمات','All themes'),()=>{archive=!archive;choices()}));
   list.scrollTop=0;
   list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});position()
  }
  function tab(k){
   field=k;category.value=k;
   for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.field===field));
   nav.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
   choices()
  }
  for(const k of Object.keys(options)){
   const b=button(labels[k],()=>tab(k));b.dataset.field=k;nav.append(b)
  }
  function open(k){
   if(tx)return;
   msg.textContent='';
   try{tx=runtime.beginPreview(mode,allowed,refresh)}catch{msg.textContent=t('تعذرت قراءة التصميم','Unable to read design');return}
   if(!tx){msg.textContent=t('التخصيص متاح بعد التوقف','Customize when parked');return}
   const initial=studio.normalize({surface:mode,layout:drive?'hybrid':'carmate',theme:'titanium',display:'dark-blue',clock:'analog',date:true,...(studio.composition?.(mode,'titanium')||{})});
   draft=tx.original||tx.saved||(drive?root.TablohAppearanceIntegration.previewLegacy(root.localStorage,mode,initial).appearance:initial);
   archive=!studio.featured.includes(draft.theme);comparing=false;load.hidden=!tx.saved;
   panel.open=false;doc.body.dataset.liveDesign=mode;
   dialog.showModal();size();tab(k);preview();
   if(!tx)return;
   observer=new MutationObserver(guard);observer.observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
   timer=setInterval(guard,750)
  }
  root.addEventListener('tabloh-speed-reading',()=>{if(tx)queueMicrotask(guard)});
  doc.addEventListener('visibilitychange',()=>{if(tx)guard()});
  doc.addEventListener('tabloh-pro-layout-editability',()=>{if(tx)guard()});
  root.addEventListener('tabloh-speed',()=>{if(tx)queueMicrotask(guard)});
  root.addEventListener('pagehide',()=>{if(tx)finish(false)})
 }
})(window);
