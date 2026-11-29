/* Presentation layer for optional smart maintenance; all persistence is injected by the app. */
(function(root){
 'use strict';
 const smart=()=>root.TablohSmart;
 const tr=(ar,a,b)=>ar?a:b;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const names=(r,ar)=>ar?r.ar:r.en;
 function panel(config,count,ar,vehicle,needsCalibration=0,egyptSourceStatus=null){
   const on=config?.enabled===true,profile=smart().profileFor(vehicle||{},config),verified=profile.kind==='verified-partial',condition=config?.conditions==='severe'?'severe':'normal';
   return `<div class="pg7-smart-row"><label class="smart-switch"><input type="checkbox" id="smartToggle" aria-label="${tr(ar,'تفعيل الصيانة الذكية','Enable smart maintenance')}" ${on?'checked':''}><span>${tr(ar,'الصيانة الذكية','Smart maintenance')}</span></label>${on?`<small>${count} ${tr(ar,'اقتراحات','suggestions')}</small>`:''}<div class="pg7-smart-actions">${on?`<button type="button" id="smartSettings" aria-label="${tr(ar,'ضبط الصيانة الذكية','Smart settings')}">⚙</button>`:''}<button type="button" id="smartInfo" aria-label="${tr(ar,'عن الصيانة الذكية','About smart maintenance')}">ⓘ</button></div></div><template id="smartInfoContent"><div class="smart-profile-summary"><strong>${verified?tr(ar,'مرجع منشور لبعض البنود فقط — غير معتمد رسميًا لنسخة سيارتك','Published partial reference — NOT approved for your exact vehicle'):profile.kind==='condition-based'?tr(ar,'بعض موديلات BMW تستخدم CBS؛ تأكد من نظام سيارتك','Some BMW models use CBS; verify your vehicle'):profile.kind==='severe-unverified'?tr(ar,'نمط شاق: لا توجد فترات مصنع مؤكدة لهذا النمط','Severe use: verified intervals unavailable'):tr(ar,'جدول تقديري عام غير مخصص لهذه السيارة — غير معتمد رسميًا','General estimated schedule — NOT approved or specific to your vehicle')}</strong>${egyptSourceStatus?`<p class="smart-egypt-source">${esc(egyptSourceStatus.label)}${egyptSourceStatus.row&&root.TablohEgyptBridge?.sourceLink(egyptSourceStatus.row)?` · <a href="${esc(root.TablohEgyptBridge.sourceLink(egyptSourceStatus.row))}" target="_blank" rel="noopener noreferrer">${tr(ar,'المصدر المصري','Egypt source')}</a>`:''}</p>`:''}${profile.source?`<a href="${profile.source}" target="_blank" rel="noopener noreferrer">${tr(ar,'فتح المصدر الرسمي','Open manufacturer source')}</a>`:''}</div><p>${tr(ar,'الصيانة الذكية اختيارية، تقترح بنودًا حسب المركبة والعداد والتاريخ والسجل وظروف التشغيل. لا تعتمد جدول مصنع إلا بمرجع مطابق؛ عدّل الفترات وفق كتيب المركبة.','Smart maintenance is optional and suggests items using the vehicle, odometer, dates, history and usage. It is not an approved factory schedule; use your vehicle manual.')}</p><p>${tr(ar,'تاريخ التفعيل ليس تاريخ آخر صيانة. البنود غير المضبوطة لا تنشئ تنبيهات استحقاق.','Activation is not the last service date. Uncalibrated items do not issue due alerts.')}</p>${needsCalibration?`<p>${needsCalibration} ${tr(ar,'بنود تحتاج ضبط الموعد','items need calibration')}</p>`:''}</template><template id="smartSettingsContent"><label class="smart-conditions">${tr(ar,'ظروف التشغيل','Usage conditions')}<select id="smartConditions"><option value="normal" ${condition==='normal'?'selected':''}>${tr(ar,'عادية','Normal')}</option><option value="severe" ${condition==='severe'?'selected':''}>${tr(ar,'شاقة (زحام/أتربة/مشاوير قصيرة)','Severe (traffic/dust/short trips)')}</option></select></label><button type="button" id="smartConfigure" class="primary">${tr(ar,'ضبط المواعيد والبنود','Edit schedules & items')}</button></template>`;

 }
 function cardEditButton(plan,ar){
   return plan?.smartKey?`<button type="button" class="smart-edit" data-smart-edit="${esc(plan.smartKey)}" aria-label="${tr(ar,'تعديل موعد','Edit schedule')} ${esc(plan.type)}">${tr(ar,'تعديل','Edit')}</button>`:'';
 }
 async function bind(ctx){
   const {vehicle,config,saveConfig,refresh,showSheet,closeSheet,toast,listRecords,lang}=ctx;
   const ar=lang==='ar';
   const toggle=document.getElementById('smartToggle');
   if(toggle)toggle.onchange=async()=>{
     toggle.disabled=true;
     try{
       const original=await config();
       const enabled=toggle.checked;
       const next=original?.baseDay && Number.isSafeInteger(Number(original.baseKm))
         ?{...original,enabled}
         :{...smart().initial(vehicle,ctx.today),...original,enabled};
       if(!next.baseDay)Object.assign(next,smart().initial(vehicle,ctx.today),{enabled});
       await saveConfig(next);await refresh();
     }catch{toggle.disabled=false;toggle.checked=!toggle.checked;toast(tr(ar,'تعذر حفظ تفضيلات الصيانة الذكية','Could not save smart maintenance settings'));}
   };
   document.getElementById('smartInfo')?.addEventListener('click',()=>showSheet(tr(ar,'عن الصيانة الذكية','About smart maintenance'),document.getElementById('smartInfoContent').innerHTML));
   document.getElementById('smartSettings')?.addEventListener('click',()=>{
    showSheet(tr(ar,'ضبط الصيانة الذكية','Smart maintenance settings'),document.getElementById('smartSettingsContent').innerHTML);
    document.getElementById('smartConditions')?.addEventListener('change',async event=>{const select=event.target;select.disabled=true;try{const old=await config();await saveConfig({...old,conditions:select.value==='severe'?'severe':'normal'});closeSheet();await refresh()}catch{select.disabled=false;toast(tr(ar,'تعذر حفظ ظروف التشغيل','Cannot save conditions'))}});
    document.getElementById('smartConfigure')?.addEventListener('click',()=>showManager(ctx));
   });
   document.querySelectorAll('[data-smart-edit]').forEach(b=>b.addEventListener('click',()=>showEditor(ctx,b.dataset.smartEdit)));
 }
 async function showManager(ctx){
   const {config,showSheet,lang}=ctx,ar=lang==='ar',settings=await config();
   const markup=smart().RULES.map(r=>{
     const overrides=settings.overrides?.[r.key]||{},recommended=smart().recommendedRule(ctx.vehicle,settings,r.key);
     return `<button type="button" data-rule="${esc(r.key)}" class="${overrides.disabled?'is-disabled':''}"><span><strong>${esc(names(r,ar))}</strong><small>${overrides.disabled?tr(ar,'معطّل','Disabled'):`${Number.isInteger(overrides.intervalKm)?overrides.intervalKm:recommended.km} ${tr(ar,'كم','km')} · ${Number.isInteger(overrides.intervalMonths)?overrides.intervalMonths:recommended.months} ${tr(ar,'شهر','months')} · ${recommended.sourceKind==='manufacturer'?tr(ar,'مرجع دليل غير معتمد','Unapproved manual ref'):recommended.sourceKind==='manual'?tr(ar,'مخصص','Custom'):recommended.sourceKind==='reference'?tr(ar,'مرجع وكيل','Dealer ref'):tr(ar,'تقديري','Estimated')}`}</small></span><span aria-hidden="true">‹</span></button>`;
   }).join('');
   showSheet(tr(ar,'تعديل الصيانة الذكية','Edit smart maintenance'),`<section class="smart-rule-manager"><p class="smart-editor-note">${tr(ar,'اختر أي بند لتغيير دورته أو موعده، أو إيقافه وحده. الصيانة اليدوية وسجل الصيانات لا يتأثران.','Select an item to change its interval, exact due point or disable it. Manual services and history stay unchanged.')}</p><div class="smart-rule-list">${markup}</div></section>`);
   document.querySelectorAll('[data-rule]').forEach(b=>b.addEventListener('click',()=>showEditor(ctx,b.dataset.rule)));
 }
 async function showEditor(ctx,key){
   const {vehicle,config,saveConfig,refresh,showSheet,closeSheet,toast,listRecords,lang}=ctx,ar=lang==='ar',r=smart().ruleFor(key);
   if(!r)return;
   const cfg=await config(),over=cfg.overrides?.[key]||{},recommended=smart().recommendedRule(vehicle,cfg,key),existing=await listRecords(),sample=smart().buildPlans(vehicle,{...smart().initial(vehicle,ctx.today),...cfg,enabled:true},existing).find(p=>p.smartKey===key);
   const nextSuggested=sample?.nextDueOdometer??'',dateSuggested=sample?.nextDueDate??'';
   const input=(name,label,value,kind,min,max,placeholder='')=>`<label>${label}<input name="${name}" type="${kind}" ${kind==='number'?`min="${min}" max="${max}" step="1"`:''} value="${esc(value)}" placeholder="${esc(placeholder)}"></label>`;
   showSheet(tr(ar,'تعديل بند الصيانة','Edit maintenance item'),`<form id="smartRuleForm" class="form sheet-form smart-rule-form"><h3 class="smart-rule-name">${esc(names(r,ar))}</h3><p class="smart-source-label">${recommended.sourceKind==='manufacturer'?tr(ar,'مرجع من دليل مصنع — لم يتم اعتماد مطابقته لنسخة سيارتك','Manual reference — not certified for this specific car'):recommended.sourceKind==='manual'?tr(ar,'تم تعديل المواعيد يدويًا','Intervals customized by user'):recommended.sourceKind==='reference'?tr(ar,'مرجع وكيل جزئي غير معتمد لسيارتك؛ راجع الكتيّب','Partial dealer reference, not approved for this exact car'):tr(ar,'موعد تقديري قابل للتعديل','Editable estimated interval')}</p><p class="smart-editor-note">${tr(ar,'أدخل موعدًا قادمًا مؤكدًا أو سجّل صيانة فعلية لتفعيل التنبيه. تاريخ تفعيل النظام ليس تاريخ آخر صيانة.','Enter an explicitly confirmed next due point or record the actual last service to enable alerts. Activation is not the last service.')}</p><div class="smart-editor-grid">${input('intervalKm',tr(ar,'كل (كم)','Every (km)'),over.intervalKm??recommended.km,'number',1,500000)}${input('intervalMonths',tr(ar,'كل (شهر)','Every (months)'),over.intervalMonths??recommended.months,'number',1,120)}${input('nextKm',tr(ar,'العداد القادم (اختياري)','Next due odometer (optional)'),over.nextKm??'','number',0,9999999,nextSuggested)}${input('nextDay',tr(ar,'التاريخ القادم (اختياري)','Next due date (optional)'),over.nextDay??'','date')}</div><p class="smart-editor-note">${tr(ar,'الموعد المقترح حاليًا:','Current estimate:')} ${nextSuggested!==''?Number(nextSuggested).toLocaleString('en-US')+' km':''} ${dateSuggested? ' · '+esc(dateSuggested):''}</p><label class="smart-switch"><input type="checkbox" name="enabled" ${over.disabled?'':'checked'}><span>${tr(ar,'تفعيل هذا البند','Enable this item')}</span></label><div class="smart-editor-actions"><button type="submit" class="primary">${tr(ar,'حفظ التعديلات','Save changes')}</button><button type="button" class="secondary" id="smartRuleReset">${tr(ar,'استعادة الافتراضي','Reset defaults')}</button></div></form>`);
   const form=document.getElementById('smartRuleForm');if(!form)return;
   const persist=async entry=>{
     const current=await config();
     const next={...smart().initial(vehicle,ctx.today),...current,overrides:{...(current.overrides||{})}};
     if(entry===null)delete next.overrides[key];else next.overrides[key]=entry;
     await saveConfig(next);closeSheet();await refresh();
   };
   const reset=document.getElementById('smartRuleReset');
   if(reset)reset.onclick=async()=>{reset.disabled=true;try{await persist(null)}catch{reset.disabled=false;toast(tr(ar,'تعذر إعادة الضبط','Reset failed'))}};
   form.onsubmit=async e=>{
     e.preventDefault();const f=new FormData(form),km=Number(f.get('intervalKm')),months=Number(f.get('intervalMonths')),nextKm=String(f.get('nextKm')??'').trim(),nextDay=String(f.get('nextDay')??'').trim();
     if(!Number.isSafeInteger(km)||km<1||km>500000||!Number.isSafeInteger(months)||months<1||months>120||nextKm!==''&&(!smart().isKm(Number(nextKm)))||nextDay!==''&&!smart().validDay(nextDay))return toast(tr(ar,'راجع المواعيد والمسافات','Check dates and intervals'));
     const button=form.querySelector('[type=submit]');button.disabled=true;
     try{await persist({intervalKm:km,intervalMonths:months,disabled:f.get('enabled')!=='on',...(nextKm!==''?{nextKm:Number(nextKm)}:{}),...(nextDay!==''?{nextDay}: {})})}catch{button.disabled=false;toast(tr(ar,'تعذر حفظ التعديلات','Could not save changes'))}
   };
 }
 const API=Object.freeze({panel,cardEditButton,bind,showEditor});root.TablohSmartUI=API;if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof globalThis!=='undefined'?globalThis:this);