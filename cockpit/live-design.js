/* In-place Design Studio. The cockpit remains mounted behind a modal. */
(function(root){
 'use strict';
 const doc=root.document;
 let close=()=>false,clearSearch=()=>{};
 root.TablohLiveDesign={close:()=>close(),clearSearch:()=>clearSearch(),install};
 function install({mode,panel,rail,shell,sections,select,index,t,icon,el}){
  const drive=mode==='drive',studio=root.TablohDesignStudio,runtime=root.TablohAppearanceRuntime;
  if(!studio||!runtime?.beginPreview)return;
  const visual=sections.get('visual').body,shelves=root.TablohAppearanceShelves;
  // Preserve classic handlers and focus management on the original nodes.
  const advanced=sections.get('theme').body;
  queueMicrotask(()=>{
   const sets=[
    [t('أشكال العدادات','Gauge styles'),'.cockpit-gauge-options'],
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
  const copy=el('span');lead.dataset.appearanceEntry='theme';
  copy.append(el('small','',t('ثيم الواجهة','Interface theme')),heading);
  lead.append(dial,copy,icon('theme'));
  const shortcut=el('div','live-shortcuts');
  const workspace=el('div','appearance-hub');workspace.dataset.surface=mode;
  const modes=el('nav','appearance-mode-switch');modes.setAttribute('aria-label',t('الواجهة المراد تخصيصها','Surface to customize'));
  for(const id of ['autohome','drive']){
   const label=id==='drive'?'Drive Mode':'AutoHome';
   const item=id===mode?el('span','',label):el('a','',label);
   if(id===mode)item.setAttribute('aria-current','page');else item.href='index.html?mode='+id+'&appearance=1';
   modes.append(item);
  }
  workspace.append(modes,lead,shortcut,msg);visual.prepend(workspace);
  const labels={
   theme:t('الثيم','Theme'),layout:t('التوزيع','Layout'),display:t('الإضاءة','Display'),
   gauge:t('عداد السرعة','Speedometer'),rpmFace:t('عداد دوران المحرك','RPM gauge'),technicalFace:t('العدادات الفنية','Technical gauges'),standby:t('شاشة الانتظار','Standby screen'),clock:t('الساعة','Clock'),variant:t('اللون','Accent'),
   background:t('الخلفية','Wallpaper'),textFont:t('نوع الخط','Font style'),textScale:t('حجم الخط','Text size'),textTone:t('لون الخط','Text tone'),cardShape:t('شكل الكروت','Card shape'),vehicleArt:t('رسم المركبة','Vehicle illustration'),vehicle:t('شكل المركبة','Vehicle shape'),color:t('لون الرسم','Illustration color'),view:t('زاوية العرض','Viewing angle'),vehicleImage:t('صورة المركبة','Vehicle image'),performance:t('الأداء','Performance'),
   reducedMotion:t('تقليل الحركة','Reduce motion'),date:t('التاريخ','Date'),
   seconds:t('الثواني','Seconds'),clockFormat:t('تنسيق الوقت','Time format'),
   digits:t('الأرقام','Digits'),wallDim:t('تعتيم الخلفية','Dimming'),masarRoad:t('خطوط الطريق','Road lines'),masarHeader:t('شريط الحالة','Status bar'),masarBackdrop:t('لون خلفية مسار','Masar background color')
  };
  const themeIds=[...studio.featured,...(studio.experimental||[]),...(drive?[]:studio.autohomeThemes||[])];
  const options={theme:themeIds,layout:[],display:studio.modes,
   gauge:studio.gauges,rpmFace:studio.rpmFaces,technicalFace:['arc','bar','numeric','segment'],clock:studio.clocks,
   variant:['default',...Object.keys(studio.variants)],background:studio.backgrounds,vehicleArt:['garage','generic'],vehicle:Object.keys(studio.vehicles),color:Object.keys(studio.colors),view:['side'],vehicleImage:['vector','personal'],
   textFont:['system','serif','mono'],textScale:['compact','normal','large'],textTone:['theme','warm','cool'],cardShape:['theme','crisp','round'],wallDim:[0,15,35,50,65,85],performance:studio.performance,reducedMotion:[false,true]};
  if(!drive)Object.assign(options,{standby:studio.standbys,masarRoad:[true,false],masarHeader:['full','compact']});
  Object.assign(options,{seconds:[false,true],clockFormat:['12','24'],digits:['western','arabic']});
  if(!drive)options.date=[false,true];
  const names={carmate:'كار ميت',automatic:'حسب النظام',light:'نهاري','dark-blue':'ليلي',amoled:'أسود',original:'الأصلي',classic:'كلاسيكي',smart:'ذكي',apps:'التطبيقات',minimal:'بسيط',legacy:'الأصلي',navigation:'ملاحة',digital:'رقمي',hybrid:'متوازن',focus:'تركيز',theme:'حسب الثيم',ring:'حلقي',analog:'عقارب',linear:'خطي',motorcycle:'دراجة',dual:'مزدوج',hud:'عرض أمامي','luxury-analog':'فاخر','retro-analog':'كلاسيكي',large:'كبير',luxury:'فاخر',sport:'رياضي',retro:'كلاسيكي',future:'مستقبلي',vehicle:'المركبة',none:'بدون',gradient:'تدرّج',road:'الطريق',solid:'موحّد',carbon:'كربون',horizon:'الأفق',mountain:'جبال',grid:'المدينة',ambient:'موجات',default:'تلقائي',ocean:'محيطي',emerald:'زمردي',titanium:'تيتانيوم',amber:'كهرماني',red:'أحمر',graphite:'جرافيت',sand:'رملي',high:'جودة عالية',balanced:'متوازن',performance:'خفيف',true:'تشغيل',false:'إيقاف',arabic:'١٢٣',western:'123'};
  Object.assign(names,{full:'كامل',system:'خط النظام',serif:'كلاسيكي',mono:'ثابت العرض',compact:'صغير',normal:'عادي',warm:'دافئ',cool:'بارد',crisp:'حواف هادية',round:'مدوّر',garage:'مركبة الجراج',generic:'رسم مخصص للثيم',vector:'من غير صورة شخصية',personal:'صورة شخصية',side:'جانبي',front:'أمامي',rear:'خلفي',top:'علوي','three-quarter':'٣/٤ مائل'});
  const baseValues={masarRoad:true,masarHeader:'full',textFont:'system',textScale:'normal',textTone:'theme',cardShape:'theme',vehicleArt:'garage'};
  const readField=k=>draft[k]??baseValues[k];
  const name=(k,v)=>k==='gauge'&&Object.hasOwn(studio.speedometerNames,v)?studio.speedometerNames[v][t(0,1)]:k==='vehicle'?studio.vehicles[v][t('ar','en')]:k==='theme'?studio.themes[v][t('ar','en')].replace(/^(كار ميت|CarMate)\s*[—·-]\s*/i,''):k==='wallDim'?v+'%':t(names[v]||String(v),v===true?'On':v===false?'Off':String(v).replace(/-/g,' '));
  const selectEntry=(id,label,action)=>{
   const item=button(label,action,'appearance-hub-entry');
   item.dataset.appearanceEntry=id;shortcut.append(item);return item
  };
  selectEntry('customize',t('تخصيص الثيم المختار','Customize selected theme'),()=>open('variant','customize'));
  selectEntry('standby',t('شاشة الانتظار','Standby screen'),()=>{
   if(!allowed())return blocked();
   if(!drive){
    const config=panel.querySelector('.standby-config');
    if(config){config.click();return}
    open('standby','standby');return
   }
   root.location.assign('index.html?mode=autohome&appearance=standby');
  });
  selectEntry('clocks',t('الساعات','Clocks'),()=>open('clock','clocks'));
  if(new URLSearchParams(root.location.search).has('appearance')){
   queueMicrotask(()=>{
    const query=new URLSearchParams(root.location.search);
    const url=new URL(root.location.href);url.searchParams.delete('appearance');root.history.replaceState(null,'',url);
    doc.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}}));
    if(query.get('appearance')==='standby')workspace.querySelector('[data-appearance-entry=standby]')?.click();
   });
  }
  // Preserve legacy assets, snapshots and transfer tools, without a second primary studio.
  const migration=el('details','appearance-migration');
  migration.append(el('summary','',t('تصميمات سابقة ونسخ احتياطي','Legacy designs and backup')));
  const legacy=button(t('استيراد الإعدادات والصور القديمة','Import previous settings and photos'),()=>{
   if(allowed())root.location.assign('../design-studio/index.html?surface='+mode+'&tools=archive');else blocked()
  });
  migration.append(legacy);
  migration.append(button(t('استعادة تصميم ع التابلوه الأصلي','Restore original Tabloh design'),()=>{
   if(!allowed())return blocked();
   const ok=drive?root.TablohCockpitLayout?.update?.({layout:'legacy'})===true:root.TablohProHomeAppearance?.select?.('original')===true;
   if(ok){runtime.deactivate(mode);refresh();msg.textContent=t('تم استرجاع التصميم الأصلي. ثيماتك المحفوظة زي ما هي.','Original restored. Saved themes are unchanged.');sync()}
  },'live-original'));
  queueMicrotask(()=>{
   // The legacy picker mounts on cockpit-ready and owns these nodes. Move them
   // after initialization, preserving handlers and hiding its duplicate theme button.
   const nested=el('div','appearance-legacy-controls');
   nested.append(advanced);
   advanced.querySelector('.cockpit-theme-choices')?.remove();
   migration.append(nested);visual.append(migration);
   const old=sections.get('theme').item;old.dataset.appearanceRetired='true';old.hidden=true;
   const standby=sections.get('standby');
   if(standby){
    standby.item.dataset.appearanceRetired='true';standby.item.hidden=true;
   }
   const controls=el('details','appearance-migration');controls.append(el('summary','',t('خيارات الواجهة والكروت','Interface and card tools')));
   for(const selector of ['[data-appearance-layout-tool]','.autohome-card-config','.favorite-arc-toggle','.pro-home-entry:not([data-touch-lock]):not([data-vehicle-studio])','[data-home-grid-editor]','[data-autohome-display-settings]']){
    const item=visual.querySelector(selector);if(item)controls.append(item)
   }
   if(controls.children.length>1)visual.append(controls)
  });
  const performanceBody=sections.get('performance')?.body;
  if(performanceBody)performanceBody.append(button(t('جودة المؤثرات وتقليل الحركة','Effects quality and reduced motion'),()=>open('performance','performance'),'settings-deck-row'));
  function blocked(){msg.textContent=t('التخصيص متاح بعد التوقف','Customize when parked')}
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
  dialog.setAttribute('aria-label',surface+' · '+t('المظهر والتصميم','Appearance and design'));
  const controls=el('div','live-console'),nav=el('div','live-nav'),list=el('div','live-list');
  const category=el('select','live-category');
  category.setAttribute('aria-label',t('كل خيارات التصميم','All design tools'));
  const families=[
   ['theme',t('الثيمات','Themes'),['theme']],
   ['text',t('الألوان والخطوط','Colors and fonts'),['variant','textFont','textScale','textTone']],
   ['layout',t('الكروت والتوزيع','Cards and layout'),['layout','cardShape']],
   ['display',t('الإضاءة والخلفيات','Lighting and wallpaper'),['display','background','wallDim',...(!drive?['masarRoad','masarHeader']:[])]],
   ['gauges',t('العدادات','Gauges'),drive?['gauge','rpmFace','technicalFace']:['gauge']],
   ['vehicle',t('مظهر المركبة','Vehicle appearance'),['vehicleArt','vehicle','color','view','vehicleImage']],
   ['clock',t('الساعة والانتظار','Clock and standby'),['clock','date','seconds','clockFormat','digits','standby']],
   ['performance',t('الأداء','Performance'),['performance','reducedMotion']]
  ];
  for(const [id,label,keys] of families){
   const group=el('optgroup');group.label=label;group.dataset.appearanceFamily=id;
   for(const k of keys.filter(k=>Object.hasOwn(options,k))){const o=el('option','',labels[k]);o.value=k;group.append(o)}
   category.append(group);
  }
  category.onchange=()=>tab(category.value);
  const title=el('strong'),note=el('span','live-note');note.setAttribute('role','status');
  const footer=el('div','live-footer'),bar=el('div','live-bar');
  const compare=button(t('قبل','Before'),()=>{
   if(!guard())return;
   comparing=!comparing;preview()
  });
  compare.dataset.appearanceCompare='';
  const imageVault=root.TablohAppearanceImages;
  async function photoTransaction(work,onError){
   const session=tx;
   const run=locked=>{
    if(session!==tx||!guard()||comparing)return;
    return work(locked);
   };
   try{if(imageVault)await imageVault.transaction(run);else run(false)}
   catch(error){if(session===tx)onError(error)}
  }
  function photoError(err,fallback){
   return err.message==='photo-capacity'?t('مكتبة الصور مليانة. اختار خلفية جاهزة أو احذف ثيم محفوظ مش محتاجه.','Photo library is full. Choose a built-in background or delete an unused saved theme.'):
    err.message==='photo-missing'?t('الصورة دي مش متاحة. اختارها تاني قبل الحفظ.','This photo is no longer available. Choose it again before saving.'):fallback;
  }
  const save=button(t('حفظ وتطبيق','Save and apply'),()=>photoTransaction(locked=>{
   const previous=tx.original||tx.saved,images=imageVault?.keep(draft,locked);
   try{if(!tx.commit(draft)){images?.undo();return}}
   catch(error){images?.undo();throw error}
   images?.done();
   const saved=draft;tx=null;finish(true);
   try{
    if(previous&&previous.theme!==saved.theme)shelves?.save(root.localStorage,previous);
    shelves?.save(root.localStorage,saved);
    imageVault?.collect(locked);
    msg.textContent=t('تم الحفظ والتطبيق','Saved and applied');
   }catch{msg.textContent=t('اتطبق التصميم، لكن تعذّر حفظ نسخة الثيم.','Applied, but the per-theme copy could not be saved.')}
  },err=>{
   note.textContent=err.message==='profile-conflict'?t('تغيّر التصميم المحفوظ. ألغِ وأعد الفتح.','Design changed. Cancel and reopen.'):photoError(err,t('تعذّر الحفظ','Save failed'));
  }),'live-save');
  const reset=button(t('استعادة الثيم','Reset theme'),()=>{
   if(!guard())return;
   const identity=themeIds.includes(draft.theme)?draft.theme:studio.featured[0];
   draft=studio.normalize({...studio.defaults,surface:mode,theme:identity,display:'dark-blue',date:true,...studio.composition(mode,identity)});
   comparing=false;preview();choices()
  });
  const resetSection=button(t('استعادة القسم','Reset section'),()=>{
   if(!guard()||!shelves)return;
   const base=shelves.defaults(mode,themeIds.includes(draft.theme)?draft.theme:studio.featured[0]);
   const keys=entry==='clocks'?['clock','date','seconds','clockFormat','digits']:field==='theme'?[]:[field];
   draft=studio.normalize({...draft,...Object.fromEntries(keys.map(k=>[k,base[k]]))});comparing=false;preview();choices()
  });
  const cancel=button(t('إلغاء','Cancel'),()=>finish(true));
  const load=button(t('المحفوظ','Saved'),()=>{if(guard()&&tx.saved){draft=tx.saved;comparing=false;preview();choices()}});
  bar.append(title,category);footer.append(cancel,compare,save);
  const nameField=el('input','appearance-preset-name');nameField.maxLength=60;nameField.placeholder=t('اسم الثيم المخصص','Custom theme name');nameField.setAttribute('aria-label',nameField.placeholder);
  const addPreset=button(t('حفظ كثيم مخصص','Save as custom theme'),()=>photoTransaction(locked=>{
   const store=presetStore();if(!store)return;
   const images=imageVault?.keep(draft,locked);
   try{store.put('p-'+(root.crypto?.randomUUID?.()||Date.now().toString(36)),nameField.value,draft)}
   catch(error){images?.undo();throw error}
   images?.done();imageVault?.collect(locked);
   nameField.value='';note.textContent=t('اتحفظ في ثيماتي المخصصة، من غير تغيير الثيم الحالي.','Saved in My themes without changing the active theme.');
   if(field==='theme')choices();
  },err=>{note.textContent=photoError(err,t('اكتب اسم للثيم وتأكد إن فيه مساحة.','Name the theme and check storage.'));}),'appearance-preset-save');
  // Secondary actions do not take a full row unless requested.
  const presetTools=el('details','appearance-preset-tools');
  const presetSummary=el('summary','',t('خيارات الحفظ والاستعادة','Save and reset options'));
  const presetRow=el('div','appearance-preset-row');presetRow.append(nameField,addPreset,load,resetSection,reset);
  presetTools.append(presetSummary,presetRow);
  const expand=button(t('ملء الشاشة','Full screen'),()=>full(!dialog.hasAttribute('data-full')),'live-expand');
  const tools=el('div','live-tools');tools.append(note,expand);
  controls.append(bar,nav,list,footer);dialog.append(controls,tools);doc.body.append(dialog);
  function full(enabled){
   dialog.toggleAttribute('data-full',enabled);
   doc.body.toggleAttribute('data-live-full',enabled);
   expand.textContent=enabled?t('تعديل','Edit'):t('ملء الشاشة','Full screen');
   expand.setAttribute('aria-expanded',String(enabled));
   if(!enabled)size()
  }
  let tx=null,draft,startDraft,field,entry='theme',comparing=false,observer,timer,priorFocus;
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
   const session=tx;tx=null;session?.cancel();root.TablohAppearanceImages?.clear();
   full(false);doc.body.removeAttribute('data-live-design');
   doc.body.style.removeProperty('--live-scale');
   dialog.close();
   if(restore&&!unsafe&&allowed()){panel.open=true;select(entry==='performance'?'performance':'visual',true,false);(priorFocus?.isConnected?priorFocus:lead).focus({preventScroll:true})}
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
   const cockpit=doc.getElementById('cockpit'),stage=cockpit?.getBoundingClientRect();
   const fit=!stage?1:vertical?(rect.top-stage.top-5)/(cockpit.offsetHeight||innerHeight):
    (rect.left-stage.left-5)/(cockpit.offsetWidth||innerWidth);
   doc.body.style.setProperty('--live-scale',String(Math.max(.12,Math.min(ratio-(vertical?.055:.035),fit))))
  }
  let pendingSize=0;
  function refreshSize(){
   if(pendingSize)return;
   pendingSize=root.requestAnimationFrame(()=>{
    pendingSize=0;
    size();
   });
  }
  root.addEventListener('resize',refreshSize);
  root.matchMedia('(orientation: landscape)').addEventListener?.('change',()=>{
   if(tx&&field==='layout'&&!dialog.hasAttribute('data-full'))choices();
  });
  function preview(){
   if(!guard())return;
   const p=comparing?tx.original:draft;
   for(const option of category.querySelectorAll('option[value=masarRoad],option[value=masarHeader]'))option.hidden=draft.theme!=='masar';
   tx.show(p);compare.textContent=comparing?t('بعد','After'):t('قبل','Before');
   compare.setAttribute('aria-pressed',String(comparing));save.disabled=comparing;
   title.textContent=drive?'Drive':'AutoHome';
   note.textContent=comparing?t('المظهر الحالي','Current'):t('معاينة','Preview')+' · '+name('theme',draft.theme);
   dialog.style.setProperty('--tone',p?studio.resolve({...p,display:'dark-blue'},true).accent:'#94ebdb');refreshSize();
   const gaugeSample=list.querySelector('.appearance-speed-sample');
   if(gaugeSample){gaugeSample.hidden=!p;if(!p){gaugeSample.replaceChildren();delete gaugeSample.dataset.speedSampleKey;}}
   if(gaugeSample&&p)root.TablohSpeedFacePreview?.render(gaugeSample,p,{visible:[...doc.querySelectorAll('#cockpit .auto-board-speed:not([hidden]),body[data-runtime=drive] #cockpit .auto-cluster')].some(node=>node.getClientRects().length)});
  }
  function presetStore(){try{return root.TablohStudioLibrary?.presets(root.localStorage)}catch{return null}}
  let libraryOpen=false;
  function library(){
   const store=presetStore();if(!store)return;
   const box=el('details','appearance-custom-library');box.open=libraryOpen;
   box.addEventListener('toggle',()=>{libraryOpen=box.open});
   box.append(el('summary','',t('ثيماتي المخصصة','My custom themes')));
   const rows=store.list().filter(r=>r.appearance.surface===mode);
   if(!rows.length)box.append(el('p','',t('الثيمات اللي تحفظها هتظهر هنا.','Themes you save appear here.')));
   for(const row of rows){
    const line=el('div','appearance-library-row');
    line.append(button(row.name,()=>{if(!guard())return;draft=row.appearance;comparing=false;preview();choices()}));
    line.append(button(t('إدارة','Manage'),()=>{
     if(!guard())return;
     const title=el('input');title.maxLength=60;title.setAttribute('aria-label',t('اسم الثيم','Theme name'));title.value=row.name;
     const confirm=el('input');confirm.type='checkbox';
     const check=el('label');check.append(confirm,doc.createTextNode(t('أيوه، احذف الثيم المحفوظ','Yes, delete saved theme')));
     function mutate(fn){if(!guard())return;try{fn();choices()}catch{note.textContent=t('تعذّر حفظ التعديل','Could not save change')}}
     line.replaceChildren(title,
      button(t('تسمية','Rename'),()=>mutate(()=>store.put(row.id,title.value,row.appearance))),
      button(t('نسخ','Duplicate'),()=>mutate(()=>store.put('p-'+(root.crypto?.randomUUID?.()||Date.now().toString(36)),title.value+' '+t('نسخة','copy'),row.appearance))),
      check,button(t('حذف','Delete'),()=>{if(confirm.checked)mutate(()=>store.remove(row.id))}));
    }));
    line.append(button(t('تصدير','Export'),()=>{
     if(!guard())return;
     const out=el('textarea');out.readOnly=true;out.value=studio.exportPreset(row.appearance);
     out.setAttribute('aria-label',t('نص الثيم للتصدير','Theme export text'));line.replaceChildren(out);out.select();
    }));box.append(line)
   }
   box.append(button(t('استيراد ثيم','Import a theme'),()=>{
    if(!guard())return;
    const input=el('textarea');input.maxLength=8192;input.setAttribute('aria-label',t('نص الثيم المستورد','Imported theme text'));
    box.append(input,button(t('معاينة الاستيراد','Preview import'),()=>{
     if(!guard())return;
     try{
      const p=studio.importPreset(input.value);
      if(p.surface!==mode)throw Error('wrong-surface');
      draft=p;comparing=false;preview();choices();
      note.textContent=t('دي معاينة. احفظه باسم لو عايز تضيفه لمكتبتك.','Preview only. Name and save it to add it to your library.');
     }catch{note.textContent=t('النص غير صالح أو الثيم لوضع تاني.','Invalid theme or a theme for another mode.')}
    }));input.focus()
   }));list.append(box)
  }
  function photoPicker(kind){
   const title=t('اختار صورة محلية','Choose a local photo');
   const label=el('label','appearance-photo-picker',title),input=el('input');
   input.type='file';input.accept='image/jpeg,image/png,image/webp';input.setAttribute('aria-label',title);label.append(input);
   input.onchange=async()=>{
    if(!guard()||!input.files?.[0])return;
    const session=tx;
    try{
     const image=await root.TablohAppearanceImages.prepare(input.files[0]);
     if(session!==tx||!guard())return;
     const id=root.TablohAppearanceImages.stage(image);
     draft=studio.normalize({...draft,...(kind==='vehicle'?{vehicleImage:'personal',vehiclePhotoRef:id}:{background:'personal',wallpaperRef:id})});
     comparing=false;preview();choices();
    }catch{if(session===tx)note.textContent=t('تعذّر فتح الصورة. جرّب JPG أو PNG أو WebP أصغر.','Could not open image. Try a smaller JPG, PNG or WebP.')}
   };
   list.append(label);
  }
  function exitToBoard(template=null){
   if(!guard())return;
   if(JSON.stringify(draft)!==JSON.stringify(startDraft)){
    note.textContent=t('احفظ التعديلات أو الغيها قبل فتح اللوحة.','Save or cancel appearance changes before opening the board.');return;
   }
   const origin=priorFocus||lead;
   finish(false);
   if(root.TablohThemeBoard?.open?.(origin,template?{template}:{}))return;
   panel.open=true;select('visual',true,false);
   msg.textContent=t('اختار ثيم بلوحة قابلة للتعديل أو جرّب بعد التوقف.','Choose a theme with an editable board, or try again when parked.');
  }
  function layoutChoices(){
   const board=root.TablohThemeBoard,defs=root.TablohThemeDefinitions;
   const wide=root.matchMedia('(orientation: landscape)').matches,ready=board?.available?.()===true;
   const toolbar=el('div','appearance-slot-layouts');
   const intro=el('p','appearance-layout-intro',wide?t('قوالب أفقي','Landscape templates'):t('قوالب رأسي','Portrait templates'));
   const hint=el('span','',ready?t('اضغط قالب للتجربة قبل الحفظ','Try a template before saving'):t('اختار ثيم يدعم لوحة الويدجتس','Choose a theme with a widget board'));
   intro.append(hint);list.append(intro,toolbar);
   const names={focus:t('تركيز','Focus'),quad:t('أربع خانات','Four slots'),grid:t('ست خانات','Six slots')};
   const svg=(tag)=>doc.createElementNS('http://www.w3.org/2000/svg',tag);
   for(const id of Object.keys(defs?.layouts||{})){
    const areas=defs.layoutPlan(id,mode,wide?'wide':'tall');
    if(!areas)continue;
    const item=button('',()=>exitToBoard(id),'appearance-layout-card');
    item.dataset.layoutTemplate=id;item.disabled=!ready;
    item.setAttribute('aria-label',defs.layouts[id][t('ar','en')]);
    const mini=svg('svg');mini.setAttribute('class','appearance-slot-layout-preview');mini.setAttribute('aria-hidden','true');
    const W=wide?144:94,H=wide?82:122;mini.setAttribute('viewBox','0 0 '+W+' '+H);
    const outer=svg('rect');outer.setAttribute('x','1');outer.setAttribute('y','1');outer.setAttribute('width',W-2);outer.setAttribute('height',H-2);outer.setAttribute('rx','7');outer.setAttribute('class','appearance-layout-outline');mini.append(outer);
    for(const [i,area] of areas.entries()){
     const [top,left,bottom,right]=area.split('/').map(Number);
     const box=svg('rect');box.setAttribute('x',String((left-1)/12*(W-10)+6.5));box.setAttribute('y',String((top-1)/12*(H-10)+6.5));
     box.setAttribute('width',String((right-left)/12*(W-10)-3));box.setAttribute('height',String((bottom-top)/12*(H-10)-3));
     box.setAttribute('rx','3');box.setAttribute('class',mode==='drive'&&i<2?'appearance-layout-slot required':'appearance-layout-slot');
     mini.append(box);
    }
    item.append(mini,el('span','appearance-layout-label',names[id]||defs.layouts[id][t('ar','en')]));toolbar.append(item);
   }
   const actions=el('div','appearance-layout-actions');
   const arrange=button(t('عدّل توزيعك الحالي','Edit current layout'),()=>exitToBoard());
   // Let a legacy AutoHome profile preserve its own in-place editor, without
   // recreating the retired preset chooser or altering its stored layout.
   arrange.disabled=!ready;actions.append(arrange);
   if(root.TablohUnifiedChrome?.openManage)actions.append(button(t('شريط الاختصارات','App dock'),()=>{
    if(!guard())return;
    if(JSON.stringify(draft)!==JSON.stringify(startDraft)){
     note.textContent=t('احفظ أو الغي التعديلات قبل تخصيص الاختصارات.','Save or cancel appearance changes before editing shortcuts.');return;
    }
    finish(false);void root.TablohUnifiedChrome.openManage();
   }));
   list.append(actions);
  }
  const sampleBackdrops={road:'night-circuit',horizon:'coastal-sunset',mountain:'mountain-sunset',grid:'night-city',gradient:'golden-abstract',ambient:'neon-wave'};
  function addOptionPreview(item,value){
   const demo=el('span','appearance-option-sample');demo.setAttribute('aria-hidden','true');
   if(field==='background'){
    demo.dataset.wall=value;
    if(Object.hasOwn(sampleBackdrops,value))demo.style.backgroundImage='url(../design-studio/production-assets/wallpapers/'+sampleBackdrops[value]+'.webp)';
    else if(value==='personal')demo.textContent='＋';
   }else if(['textFont','textScale','textTone'].includes(field)){
    demo.textContent=t('ع التابلوه','Tabloh');demo.dataset.textField=field;demo.dataset.textValue=value;
   }else if(field==='display'){
    const c=studio.resolve({...draft,display:value},value!=='light');demo.style.background=c.background;demo.style.color=c.ink;
    demo.textContent='◐';
   }else if(field==='cardShape'){
    demo.dataset.sampleShape=value;demo.textContent='▰';
   }else if(['clock','clockFormat','digits','seconds','date'].includes(field)){
    let hour=field==='clockFormat'&&value==='24'?'20':'08';
    let str=field==='date'&&value?t('٢١ ديسمبر','21 December'):hour+':42'+(field==='seconds'&&value?':19':'');
    if(field==='digits'&&value==='arabic')str=str.replace(/[0-9]/g,c=>'٠١٢٣٤٥٦٧٨٩'[Number(c)]);
    demo.dataset.sampleClock=field==='clock'?value:'numeric';demo.dir='ltr';
    if(field==='clock'&&['analog','luxury','sport','retro'].includes(value))demo.textContent='◷';
    else demo.textContent=str;
   }else if(['rpmFace','technicalFace'].includes(field)){
    const profile=studio.normalize({...draft,[field]:value});
    const face=root.TablohInstrumentPresentation?.face(field==='rpmFace'?'0C':'2F',profile);
    if(!face)return;
    demo.dataset.sampleGauge=face;
    demo.textContent=face==='arc'?'◜—◝':face==='segment'?'▥':face==='bar'?'━━':'—';
   }else if(['vehicle','view','vehicleArt'].includes(field)&&root.TablohStudioRender?.vectorVehicle){
    const profile=studio.normalize({...draft,[field]:value}),art=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    art.setAttribute('class','appearance-option-vehicle');
    root.TablohStudioRender.vectorVehicle(art,profile,{});
    demo.append(art);
   }else if(field==='standby'){
    demo.dataset.sampleStandby=value;
    demo.textContent={digital:'08:42',analog:'◷',vehicle:'▰',minimal:'08:42',sport:'◷',scenic:'◒',weather:'☀',prayer:'◷',media:'♫'}[value]||'—';
   }else if(field==='color'&&studio.colors[value]){
    demo.style.background=studio.colors[value];
   }else if(field==='masarRoad'){
    demo.textContent=value?'╱':'—';demo.dataset.sampleRoad=String(value);
   }else return;
   item.classList.add('appearance-option-with-preview');item.prepend(demo);
  }
  function choices(){
   list.replaceChildren();list.dataset.tool=field;
   options.view=studio.views(draft.vehicle).filter(v=>v!=='three-quarter'||root.TablohProductionArt?.vehicleId(draft.vehicle,v));
   if(field==='layout'){layoutChoices();list.scrollTop=0;return;}
   const values=options[field]||[];
   if(!drive&&field==='gauge'&&root.TablohSpeedFacePreview){
    const sample=el('figure','appearance-speed-sample live-speed-sample');list.append(sample);
    root.TablohSpeedFacePreview.render(sample,comparing?tx.original||draft:draft,{visible:[...doc.querySelectorAll('#cockpit .auto-board-speed:not([hidden]),body[data-runtime=drive] #cockpit .auto-cluster')].some(node=>node.getClientRects().length)});
   }
   if(values.length>10){
    const searchBox=el('input','appearance-option-search');searchBox.type='search';
    searchBox.placeholder=t('ابحث في الاختيارات','Search options');searchBox.setAttribute('aria-label',searchBox.placeholder);
    searchBox.oninput=()=>{
     const q=normalize(searchBox.value);
     for(const item of list.querySelectorAll('[data-value]'))item.hidden=!!q&&!normalize(item.textContent+' '+item.dataset.value).includes(q);
     for(const label of list.querySelectorAll('.appearance-experimental-label'))label.hidden=!!q;
    };
    list.append(searchBox);
   }
   if(field==='background'&&draft.theme==='masar'){
    const swatch=el('input','masar-background-input');swatch.type='color';swatch.value=draft.masarBackdrop||'#0a1018';
    swatch.setAttribute('aria-label',labels.masarBackdrop);
    const swatchLabel=el('label','masar-background-label',labels.masarBackdrop);swatchLabel.append(swatch);
    swatch.onchange=()=>{if(guard()){draft=studio.normalize({...draft,masarBackdrop:swatch.value});preview();}};
    list.append(swatchLabel,button(t('استعادة لون الخلفية','Restore background color'),()=>{
     if(!guard())return;draft=studio.normalize({...draft,masarBackdrop:undefined});swatch.value='#0a1018';preview();
    }));
   }
   let experimentalLabel=false;
   for(const value of values){
    const experimental=field==='theme'&&(studio.experimental?.includes(value)||studio.autohomeThemes?.includes(value));
    if(experimental&&!experimentalLabel){experimentalLabel=true;list.append(el('p','appearance-experimental-label',t('ثيمات إضافية','Additional themes')));}
    const item=button(name(field,value),()=>{
     if(!guard())return;
     if(field==='theme'){
      if(value!==draft.theme)draft=shelves?.load(root.localStorage,mode,value)||shelves?.defaults(mode,value)||studio.normalize({...draft,theme:value,variant:'default',...studio.composition(mode,value)});
     }else{
      if(field==='background'&&value==='personal'&&!draft.wallpaperRef&&!root.TablohStudioLibrary?.photoStore(root.localStorage).get('wallpaper')){
       list.querySelector('input[type=file]')?.click();return
      }
      if(field==='vehicleImage'&&value==='personal'&&!draft.vehiclePhotoRef&&!root.TablohStudioLibrary?.photoStore(root.localStorage).get('vehicle')){
       list.querySelector('input[type=file]')?.click();return
      }
      const patch=field==='vehicleArt'?{vehicleImage:'vector'}:['vehicle','color','view'].includes(field)?{vehicleArt:'generic',vehicleImage:'vector'}:{};
      draft=studio.normalize({...draft,[field]:value,...patch});
     }
     comparing=false;preview();
     for(const n of list.querySelectorAll('[data-value]'))n.setAttribute('aria-pressed',String(n===item))
    });
    if(field==='theme'&&root.TablohSignatureDials?.designs.includes(value))item.dataset.scenery=value;
    if(experimental)item.dataset.experimentalTheme='';
    item.dataset.value=String(value);item.setAttribute('aria-pressed',String(readField(field)===value));
    if(field==='theme'||field==='variant'){
     const mark=el('i');mark.style.background=field==='theme'?studio.themes[value].accent:studio.variants[value]||'currentColor';item.prepend(mark)
    }
    addOptionPreview(item,value);list.append(item)
   }

   if(field==='theme')library();
   if(field==='cardShape')list.append(button(t('عدّل توزيعك الحالي','Edit current layout'),()=>exitToBoard()));
   if(['vehicleArt','vehicle','color','view','vehicleImage'].includes(field)){
    const hint=el('small','appearance-vehicle-note',t('التعديلات دي للصورة في الثيم بس. بيانات المركبة وصورها الأصلية بتفضل في الجراج.','Changes affect this theme only. Garage records and original photos are unchanged.'));
    list.append(hint);
   }
   if(field==='background'||field==='vehicleImage')photoPicker(field==='vehicleImage'?'vehicle':'wallpaper');
   list.append(presetTools);list.scrollTop=0
  }
  function tab(k){
   if(['masarRoad','masarHeader'].includes(k)&&draft.theme!=='masar')k='background';
   field=k;category.value=k;resetSection.hidden=k==='theme';
   const active=families.find(row=>row[2].includes(field))?.[0];
   for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.field===active));
   nav.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
   choices();refreshSize();
  }
  for(const [id,label,keys] of families){
   const b=button(label,()=>tab(keys.find(k=>Object.hasOwn(options,k))));b.dataset.field=id;nav.append(b)
  }
  function open(k,kind='theme'){
   if(tx)return;
   msg.textContent='';priorFocus=doc.activeElement;entry=kind;
   try{tx=runtime.beginPreview(mode,allowed,refresh)}catch{msg.textContent=t('تعذرت قراءة التصميم','Unable to read design');return}
   if(!tx){msg.textContent=t('التخصيص متاح بعد التوقف','Customize when parked');return}
   const initial=studio.normalize({surface:mode,layout:drive?'hybrid':'carmate',theme:studio.featured[0],display:'dark-blue',clock:'analog',date:true,...(studio.composition?.(mode,studio.featured[0])||{})});
   draft=tx.original||tx.saved||(drive?root.TablohAppearanceIntegration.previewLegacy(root.localStorage,mode,initial).appearance:initial);
   startDraft=draft;
   comparing=false;load.hidden=!tx.saved;
   for(const item of category.options)item.hidden=kind==='clocks'?!['clock','date','seconds','clockFormat','digits'].includes(item.value)
    :kind==='performance'?!['performance','reducedMotion'].includes(item.value):['performance','reducedMotion'].includes(item.value);
   for(const item of nav.children)item.hidden=kind==='clocks'?item.dataset.field!=='clock'
    :kind==='performance'?item.dataset.field!=='performance':item.dataset.field==='performance';
   resetSection.hidden=k==='theme';libraryOpen=false;presetTools.open=false;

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
