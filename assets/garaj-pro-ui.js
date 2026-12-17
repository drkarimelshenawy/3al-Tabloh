/* Bilingual namespaced UI, no user HTML interpolation. */
(function(root){'use strict';const core=root.TablohGarajPro;
const t=(ar,a,b)=>ar?a:b;
// 24px optical grid. The glyphs are fixed markup, never user or catalog HTML.
const lineGlyphs=Object.freeze({
 telegram:'<path d="M21 4 3 11l6 2 2 6 3-4 4 3zM9 13l7-5-5 7"/>',
 home:'<path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9"/>',
 car:'<path d="M4 17v3m16-3v3M3 12l2-1 2-5h10l2 5 2 1v5H3zm3-1h12M6.5 14h1m9 0h1"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M10 3h4l.5 2.4 1.7.9 2.3-.7 2 3.5-1.7 1.7v2l1.7 1.7-2 3.5-2.3-.7-1.7.9L14 21h-4l-.5-2.4-1.7-.9-2.3.7-2-3.5 1.7-1.7v-2L3.5 9.5l2-3.5 2.3.7 1.7-.9z"/>',
 user:'<circle cx="12" cy="8" r="3.25"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/>',
 save:'<path d="M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 0v6h10V3M7 21v-8h10v8"/>',
 undo:'<path d="M9 4 4 9l5 5M4 9h10a5 5 0 1 1 0 10h-3"/>',
 calculator:'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8 7h8M8.5 11h.01m3.5 0h.01m3.5 0h.01M8.5 15h.01m3.5 0h.01m3.5 0v3M8.5 18h.01m3.5 0h.01"/>',
 droplet:'<path d="M12 3c3.1 4.3 6 7.5 6 11a6 6 0 1 1-12 0c0-3.5 2.9-6.7 6-11zm-3 12a3 3 0 0 0 3 3"/>',
 history:'<path d="M3 11a9 9 0 1 1 2.8 7.5M3 5v6h6m3-4v5l3 2"/>',
 backup:'<path d="M6 18a4 4 0 0 1-.6-7.95 6.6 6.6 0 0 1 12.7.45A3.75 3.75 0 0 1 19 18h-3m-8 0H6m6 3v-8m-3 3 3-3 3 3"/>',
 language:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 add:'<path d="M12 5v14M5 12h14"/>',
 back:'<path d="m11 6-6 6 6 6m-6-6h14"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 delete:'<path d="M4 6h16m-14 0 1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
 ac:'<path d="M12 3v18M4.2 7.5l15.6 9m0-9-15.6 9M9 4l3 3 3-3m-6 16 3-3 3 3"/>',
 alignment:'<circle cx="12" cy="12" r="7"/><path d="M12 3v4m0 10v4M3 12h4m10 0h4"/><circle cx="12" cy="12" r="2"/>',
 battery:'<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M6 7V4m12 3V4M7 13h4m4 0h4m-2-2v4"/>',
 bell:'<path d="M6 9a6 6 0 1 1 12 0v4l2 3v1H4v-1l2-3zm4 11a2 2 0 0 0 4 0"/>',
 belts:'<path d="M7 5h9a6 6 0 0 1 0 12H7a6 6 0 0 1 0-12z"/><circle cx="7" cy="11" r="2.5"/><circle cx="16" cy="11" r="2.5"/>',
 brakes:'<circle cx="12" cy="12" r="8"/><path d="M18.5 7h2v10h-2M4 8H2m2 8H2"/><circle cx="12" cy="12" r="3"/>',
 camera:'<path d="M8 6 9.5 4h5L16 6h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="3.5"/>',
 chain:'<path d="m9 7 2-2a4 4 0 0 1 6 6l-2 2m0 4-2 2a4 4 0 0 1-6-6l2-2m0 4 6-6"/>',
 clutch:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 4v4m0 8v4M4 12h4m8 0h4"/>',
 cng:'<path d="M7 8a5 5 0 0 1 10 0v9a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4zm3-5V2h4v1m-4 11h4"/>',
 directory:'<path d="M4 5h6l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 1-2z"/>',
 document:'<path d="M6 3h8l4 4v14H6zm8 0v5h4M9 12h6m-6 4h6"/>',
 edit:'<path d="m5 14-1 6 6-1L20 9a2 2 0 0 0 0-3l-2-2a2 2 0 0 0-3 0zm8-8 5 5"/>',
 expense:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4m4 0h2"/>',
 filter:'<path d="M3 4h18v3l-7 7v5l-4 2v-7L3 7z"/>',
 fluids:'<path d="M10 3c2.5 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2.5-5 5-9zM17 11c2 2.8 4 5 4 7a3 3 0 0 1-5.4 1.8"/>',
 fuel:'<path d="M4 21V4h9v17M4 9h9M2 21h13m-2-10h2a2 2 0 0 1 2 2v4a2 2 0 0 0 4 0V8l-3-3m0 0v4h3"/>',
 gauge:'<path d="M4 17a8 8 0 1 1 16 0v2H4zm8 0 4-5M7 13l1 1m4-5v1m5 4 1-1"/>',
 grease:'<path d="m4 19 5-5m-2-2 5 5 7-7-5-5zm8-6 3-3 3 3-3 3M3 21h4"/>',
 inspection:'<path d="M7 5H4v16h16V5h-3m-8 9 2 2 4-5"/><rect x="8" y="3" width="8" height="4" rx="1"/>',
 lights:'<path d="M13 6c-5 0-9 2.7-9 6s4 6 9 6zm4 2h4m-4 4h4m-4 4h4"/>',
 nextservice:'<path d="M14 6a5 5 0 0 0-6 6l-4 4a2.8 2.8 0 0 0 4 4l4-4a5 5 0 0 0 6-6l-3 3-3-1-1-3z"/>',
 oil:'<path d="M4 11h12l5-3v3l-5 5H7l-3-3zm5 0V7m-2 0h6m-9 6H2v-3h2m15 7h.01"/>',
 other:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 parking:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M10 17V7h3a2.5 2.5 0 0 1 0 5h-3"/>',
 plugs:'<path d="M8 3v5m8-5v5M6 8h12v2a6 6 0 0 1-12 0zm6 8v5"/>',
 rain:'<path d="M6 13a3 3 0 0 1-.3-6 5.5 5.5 0 0 1 10.4.6A2.8 2.8 0 1 1 18 13H6zm1 3-1 3m6-3-1 3m6-3-1 3"/>',
 report:'<path d="M4 4v16h16M8 16v-4m4 4V8m4 8v-6m4 6V5"/>',
 share:'<circle cx="5" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m7 11 9-5m-9 7 9 5"/>',
 sos:'<path d="M3 20h18L12 4zm9-10v4m0 3h.01"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 suspension:'<path d="M8 3h8m-4 0v3l4 2-8 3 8 3-8 3 4 2v2m-4 0h8"/>',
 transmission:'<path d="M5 5v14m7-14v14m7-14v14M5 12h14M4 5h2m5 0h2m5 0h2m-16 14h2m5 0h2m5 0h2"/>',
 trip:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6h7a3.25 3.25 0 0 1 0 6H9a3 3 0 0 0 0 6h6.5"/>',
 tyres:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><path d="m12 7 1 4 4 1m-5 5-1-4-4-1"/>',
 wallet:'<path d="M20 9V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V7m18 6h-5v4h5"/>',
 wash:'<path d="M4 20v-4l2-4h12l2 4v4m-16-3h16M6 5l-1 2m7-3-1 2m7-1-1 2"/>',
 wipers:'<path d="M4 9a16 16 0 0 1 16 0l-2 8H6zm4 8 8-6"/>',
 diagnostics:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M6 12h4l2-3 2 6 2-3h2"/>',
 transfer:'<path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/>',
 attachment:'<path d="m8 13 7-7a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l8-8m-5 10a1.6 1.6 0 0 0 2 2l7-7"/>',
 moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z"/>',
 install:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
 about:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 insurance:'<path d="M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6zm-4 9 3 3 5-5"/>',
 license:'<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8" cy="10" r="1.5"/><path d="M6 15h4m4-5h4m-4 4h4"/>',
 map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/>',
 music:'<path d="M9 17V6l12-2v11M9 9l12-2"/><ellipse cx="6" cy="17" rx="3" ry="2"/><ellipse cx="18" cy="15" rx="3" ry="2"/>',
 apps:'<rect x="4" y="4" width="6" height="6" rx="1.4"/><rect x="14" y="4" width="6" height="6" rx="1.4"/><rect x="4" y="14" width="6" height="6" rx="1.4"/><rect x="14" y="14" width="6" height="6" rx="1.4"/>',
 search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
 phone:'<path d="M6 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-2l-5-2-1.5 2c-3.6-1.5-7-4.9-8.5-8.5L8 8z"/>',
 volume:'<path d="M4 9h4l5-4v14l-5-4H4zm12 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
 mute:'<path d="M4 9h4l5-4v14l-5-4H4zm12 1 4 4m0-4-4 4"/>',
 bluetooth:'<path d="m7 7 10 10-5 4V3l5 4L7 17"/>',
 wifi:'<path d="M3 9a14 14 0 0 1 18 0M6 12a9 9 0 0 1 12 0m-9 3a4.5 4.5 0 0 1 6 0m-3 4h.01"/>',
 usb:'<path d="M12 18V3m-2 3 2-3 2 3m-2 10-5-4V9m5 5 5-4V7"/><circle cx="12" cy="20" r="2"/><rect x="16" y="5" width="2" height="2"/>',
 play:'<path d="m9 5 10 7-10 7z"/>',
 pause:'<path d="M9 5v14m6-14v14"/>',
 previous:'<path d="m17 6-9 6 9 6zM5 6v12"/>',
 next:'<path d="m7 6 9 6-9 6zM19 6v12"/>',
 check:'<path d="m5 12 4 4 10-9"/>',
 chevron:'<path d="m10 6 6 6-6 6"/>'
});
const iconAlias=Object.freeze({cars:'car',maintenance:'nextservice',reports:'report',activity:'report',more:'settings',odometer:'gauge',pump:'fuel',money:'wallet',calc:'calculator',drop:'droplet',cockpit:'gauge',trips:'trip','egypt-market':'directory',roadside:'sos',documents:'document',attachments:'attachment',log:'history'});
function semanticIcon(name){const key=String(name),ref=Object.hasOwn(iconAlias,key)?iconAlias[key]:key,asset=Object.hasOwn(lineGlyphs,ref)?ref:'other';return '<svg class="gpro-icon g4-icon tabloh-line-icon" data-icon="'+asset+'" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+lineGlyphs[asset]+'</g></svg>'}
const raster=(name,kind,cls)=>'<img class="'+cls+'" src="assets/garaj-pro/'+kind+'/'+name+'.png" alt="" aria-hidden="true" loading="lazy">';
function img(name,kind='icons',cls='gpro-icon'){
 // The original pump graphic is a retained part of the dedicated refuel design.
 if(kind==='icons'&&name!=='fuel')return semanticIcon(name);
 if(kind==='indicators'&&(name==='insurance'||name==='license'))return semanticIcon(name);
 return raster(name,kind,cls);
}
function docFields(doc,ar){const p=core.prefs(doc);return '<fieldset class="gpro-reminders"><legend>'+t(ar,'تذكيرات انتهاء المستند','Document expiry reminders')+'</legend><label class="gpro-check"><input name="reminderEnabled" type="checkbox" '+(p.enabled?'checked':'')+'>'+t(ar,'تفعيل التذكيرات','Enable reminders')+'</label><div class="pg6-reminder-options">'+[30,15,7,3,1,0].map(n=>'<label class="gpro-check"><input type="checkbox" data-doc-lead="'+n+'" '+(p.days.includes(n)?'checked':'')+'>'+(n===0?t(ar,'يوم الانتهاء','Expiry day'):n+' '+t(ar,'يوم','days'))+'</label>').join('')+'</div><label>'+t(ar,'المدد المختارة / مدة مخصصة','Selected days / custom days')+'<input name="reminderLeadDays" inputmode="text" value="'+p.days.join(', ')+'" maxlength="100"></label><small>'+t(ar,'التنبيه 9 صباحًا عند سماح أندرويد.','9 AM when Android permits notifications.')+'</small></fieldset>'}
function bindDocFields(host=document){for(const group of host.querySelectorAll('.gpro-reminders:not([data-leads-bound])')){group.dataset.leadsBound='1';const field=group.querySelector('[name=reminderLeadDays]'),checks=[...group.querySelectorAll('[data-doc-lead]')];if(!field)continue;const refresh=()=>{try{const values=core.parseDays(field.value);checks.forEach(c=>c.checked=values.includes(+c.dataset.docLead))}catch{}};field.addEventListener('input',refresh);for(const c of checks)c.addEventListener('change',()=>{try{const values=new Set(core.parseDays(field.value));c.checked?values.add(+c.dataset.docLead):values.delete(+c.dataset.docLead);field.value=[...values].sort((a,b)=>b-a).join(', ')}catch{refresh()}})}}
function docSummary(doc,ar){const p=core.prefs(doc);return '<p class="gpro-reminder-summary">'+img('bell')+' '+(p.enabled&&p.days.length?t(ar,'التذكير قبل: ','Remind before: ')+p.days.join(' · ')+t(ar,' يوم',' days'):t(ar,'التذكيرات متوقفة','Reminders off'))+'</p>'}
function empty(name,ar,a,b){return '<div class="gpro-empty">'+img(name,'illustrations','gpro-empty-art')+'<p>'+t(ar,a,b)+'</p></div>'}
function apply(theme,background='none'){const e=document.documentElement;e.dataset.gproTheme=theme.mode;e.dataset.gproAccent=theme.accentKey;e.dataset.gproBackground=['glow','titanium'].includes(background)?background:'none';for(const k of ['bg','surface','text','muted','border','accent'])e.style.setProperty('--gpro-'+k,theme[k])}
function settings(ar,mode,accent,background='none'){
 const T=(a,b)=>t(ar,a,b),selected=['light','dark'].includes(mode)?mode:'auto';
 const modes=[['auto','تلقائي','System'],['light','فاتح','Light'],['dark','داكن','Dark']];
 const backgrounds=[['none','سادة','Plain'],['glow','إضاءة متدرجة','Glow'],['titanium','تيتانيوم','Titanium']];
 const colors=[['orange','برتقالي','Orange'],['teal','فيروزي','Teal'],['blue','أزرق','Blue'],['purple','بنفسجي','Purple']];
 return `<section class="pg7-appearance app-appearance-clean">
 <section class="panel gpro-appearance" aria-label="${T('اختيارات المظهر','Appearance options')}">
  <fieldset id="gproMode" class="app-mode-group"><legend>${T('الوضع','Mode')}</legend><div class="app-mode-grid">${modes.map(([v,a,b])=>`<label class="app-mode-choice"><input type="radio" name="appAppearanceMode" value="${v}" ${selected===v?'checked':''}><span>${T(a,b)}</span></label>`).join('')}</div></fieldset>
  <h3 id="appBgLabel">${T('الخلفية','Background')}</h3><div id="gproBackground" class="pg7-background-grid" role="group" aria-labelledby="appBgLabel">${backgrounds.map(([v,a,b])=>`<button type="button" data-pg7-background="${v}" aria-pressed="${background===v}"><span class="pg7-background-sample" aria-hidden="true"></span>${T(a,b)}</button>`).join('')}</div>
  <h3 id="appAccentLabel">${T('اللون المميز','Accent color')}</h3><div class="gpro-accent-grid" role="group" aria-labelledby="appAccentLabel">${colors.map(([v,a,b])=>`<button type="button" data-gpro-accent="${v}" aria-pressed="${accent===v}"><i aria-hidden="true"></i>${T(a,b)}</button>`).join('')}</div>
 </section>
 <article class="panel pg7-preview" aria-label="${T('معاينة المظهر','Appearance preview')}">
  <small>${T('معاينة مباشرة','Live preview')}</small>
  <div class="pg7-preview-art"><div class="pg7-preview-copy"><strong>${semanticIcon('cars')} ${T('بطاقة المركبة','Vehicle card')}</strong><span class="pg7-preview-action">${T('زر رئيسي','Primary action')}</span></div></div>
 </article>
 <details class="panel clean-disclosure app-appearance-advanced"><summary>${T('خيارات متقدمة','Advanced options')}</summary><div id="appAppearanceTools"></div></details>
 </section>`;
}

function maintenanceAsset(item){
 const s=String(item||'').toLowerCase();
 const rules=[[/زيت المحرك|engine oil/,'oil'],[/فلتر|filter/,'filter'],[/فرامل|تيل|brake/,'brakes'],[/إطار|اطار|كاوتش|ضغط|tyre|tire/,'tyres'],[/بطاري|battery/,'battery'],[/تبريد|ردياتير|coolant|fluid|سوائل/,'fluids'],[/سلسلة|جنزير|chain/,'chain'],[/سير|كاتين|belt/,'belts'],[/بوجيه|spark|plug/,'plugs'],[/فتيس|ناقل|transmission|gearbox/,'transmission'],[/تكييف|air conditioning|cabin/,'ac'],[/دبرياج|clutch/,'clutch'],[/عفشة|تعليق|suspension/,'suspension'],[/زوايا|alignment/,'alignment'],[/مساح|wiper/,'wipers'],[/إضاء|انوار|أنوار|light/,'lights'],[/تشحيم|grease/,'grease'],[/فحص|inspection/,'inspection'],[/غسيل|wash/,'wash']];
 return rules.find(([re])=>re.test(s))?.[1]||'nextservice';
}

function decorate(host=document){root.TablohGarageContent?.renderGarage(host);const map={home:'gauge',cars:'gauge',fuel:'fuel',maintenance:'nextservice',documents:'document',expenses:'expense',reports:'report',attachments:'camera',tools:'directory',settings:'settings',backup:'backup',user:'user',drivers:'document',language:'language',cockpit:'gauge',trips:'trip',diagnostics:'inspection','egypt-market':'directory',roadside:'sos',transfer:'share',install:'other',about:'report'};for(const b of host.querySelectorAll('.settings-tile[data-settings],.side-drawer [data-short]')){const key=b.dataset.settings||b.dataset.short,name=map[key];if(!name||b.querySelector('.gpro-icon'))continue;const slot=b.querySelector('.drawer-icon')||b.querySelector(':scope > b');if(slot){slot.innerHTML=semanticIcon(name);slot.setAttribute('aria-hidden','true')}}
 const ar=document.documentElement.lang!=='en';
 const addGraphic=(b,name,label,only=false)=>{if(b.querySelector('.gpro-icon'))return;if(only){if(!b.hasAttribute('aria-label'))b.setAttribute('aria-label',label);b.innerHTML=semanticIcon(name)}else{b.insertAdjacentHTML('afterbegin',semanticIcon(name));b.classList.add('g4-action')}};
 for(const b of host.querySelectorAll('button.circle-add,button.close-drawer,button.notification-close,button#rfBack')){const add=b.classList.contains('circle-add');if(/^[+＋×✕]$/.test(b.textContent.trim()))addGraphic(b,add?'add':'close',add?t(ar,'إضافة','Add'):t(ar,'إغلاق','Close'),true)}
 for(const b of host.querySelectorAll('button.settings-back,button#back,button#odoBack,button.car-catalog-back')){
  const label=t(ar,'رجوع','Back'),iconOnly=b.matches('.access-back,#odoBack,.car-catalog-back');
  if(iconOnly){addGraphic(b,'back',label,true);continue}
  if(!b.querySelector('svg[data-icon="back"]')){
   for(const n of b.childNodes)if(n.nodeType===3)n.textContent=n.textContent.replace(/^\s*[‹›←→]\s*|\s*[‹›←→]\s*$/g,'');
   addGraphic(b,'back',label);
  }
  b.classList.add('g4-action');
 }
 for(const b of host.querySelectorAll('button[data-g3-delete],button[data-doc-delete],button[data-expense-delete]'))addGraphic(b,'delete',t(ar,'حذف','Delete'));
}
root.TablohGarajProUI=Object.freeze({docFields,bindDocFields,docSummary,empty,apply,settings,decorate,img,maintenanceAsset,semanticIcon});
})(globalThis);
