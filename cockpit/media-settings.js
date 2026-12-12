/* Media settings (spec 44) and media diagnostics (spec 47). The settings panel
   edits only the preferences the app actually stores, under the same key the
   smart-media controller reads, and says plainly which media settings do not
   exist yet. The diagnostics panel reports state and a copyable summary that
   carries no secrets: no tokens, no file paths, no full package lists. */
(function(root){'use strict';
 const KEY='3al-tabloh:smart-media:v1';
 const MODES=['auto','fixed','local'];
 const L=(value,en)=>value[en?'en':'ar'];
 const clean=(value,limit=60)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,limit):'';
 function normalizePrefs(value){
  const source=value&&typeof value==='object'?value:{};
  const mode=MODES.includes(source.mode)?source.mode:'auto';
  return {mode,
   defaultApp:clean(source.defaultApp,80),
   localOnly:source.localOnly===true,
   driveLocalMuted:source.driveLocalMuted===true,
   driveDockDefaultLabel:clean(source.driveDockDefaultLabel,40),
   driveDockDefaultPackage:clean(source.driveDockDefaultPackage,80)};
 }
 function settingsView(value,lang='ar'){
  const prefs=normalizePrefs(value),en=lang==='en';
  return [
   {key:'mode',kind:'select',value:prefs.mode,options:[{value:'auto',label:en?'Automatic':'تلقائي'},
    {value:'fixed',label:en?'Fixed app':'تطبيق محدد'},{value:'local',label:en?'Local file':'ملف محلي'}],
    label:en?'Source mode':'وضع المصدر'},
   {key:'defaultApp',kind:'text',value:prefs.defaultApp,label:en?'Default app package':'باكدج التطبيق المحدد',
    hint:en?'Only used in fixed mode':'بيتستخدم في وضع التطبيق المحدد بس'},
   {key:'localOnly',kind:'toggle',value:prefs.localOnly,label:en?'Never control other apps':'لا تتحكم في تطبيقات تانية'},
   {key:'driveLocalMuted',kind:'toggle',value:prefs.driveLocalMuted,label:en?'Mute the local player while driving':'اكتم المشغّل المحلي أثناء القيادة'}
  ];
 }
 function absentSettings(lang='ar'){
  const en=lang==='en';
  return [en?'Equaliser, crossfade and playback speed for other apps do not exist here.':'الـ equalizer والـ crossfade وسرعة التشغيل لتطبيقات تانية مش موجودة هنا.',
   en?'Ducking depth applies to our own player only; see the audio priority simulator.':'عمق التخفيض بيتطبق على مشغّلنا بس؛ شوف محاكي أولويات الصوت.'];
 }
 function diagnosticsView({supported=false,session=null,prefs=null,lastError=null,localSrc=false}={},lang='ar'){
  const en=lang==='en',clean_=normalizePrefs(prefs);
  return {rows:[
   {label:en?'Native media control':'التحكم الأصلي','value':supported?(en?'available':'متاح'):(en?'unavailable':'غير متاح')},
   {label:en?'Active session':'الجلسة النشطة',value:session?(clean(session.packageName,60)||'session'):(en?'none':'لا توجد')},
   {label:en?'Source mode':'وضع المصدر',value:clean_.mode},
   {label:en?'Local file loaded':'ملف محلي محمّل',value:localSrc?(en?'yes':'نعم'):(en?'no':'لا')},
   {label:en?'Last command failure':'آخر فشل أمر',value:lastError?(clean(lastError.code,40)||'error')+(Number.isSafeInteger(lastError.at)?' · '+new Date(lastError.at).toISOString():''):(en?'none':'لا يوجد')}
  ]};
 }
 function technicalSummary(view,lang='ar'){
  const en=lang==='en';
  if(!view||!Array.isArray(view.rows))return '';
  return [en?'Media diagnostics':'تشخيص الوسائط',
   ...view.rows.map(row=>row.label+': '+row.value),
   en?'No token, file path or full package list is included.':'مفيش توكن ولا مسار ملف ولا قائمة باكدجات كاملة.'].join('\n');
 }
 const api={KEY,MODES,normalizePrefs,settingsView,absentSettings,diagnosticsView,technicalSummary};
 root.TablohMediaSettings=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar';
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function readPrefs(){try{return normalizePrefs(JSON.parse(root.localStorage?.getItem(KEY)||'{}'))}catch{return normalizePrefs(null)}}
 function writePrefs(prefs){
  try{root.localStorage.setItem(KEY,JSON.stringify({...JSON.parse(root.localStorage.getItem(KEY)||'{}'),...prefs}))}catch{/* storage blocked: keep on screen only */}
 }
 function renderSettings(){
  const host=doc.getElementById('media-settings');
  if(!host)return;
  const prefs=readPrefs();
  host.replaceChildren();
  const form=node('div','obd-history-filters');
  for(const field of settingsView(prefs,lang())){
   const wrap=node('label','obd-history-field');
   wrap.append(node('span','',field.label));
   if(field.kind==='select'){
    const select=node('select');select.id='media-setting-'+field.key;
    for(const option of field.options){
     const entry=node('option','',option.label);entry.value=option.value;
     if(option.value===field.value)entry.selected=true;
     select.append(entry);
    }
    select.addEventListener('change',()=>{writePrefs({[field.key]:select.value});renderSettings()});
    wrap.append(select);
   }else if(field.kind==='toggle'){
    const box=node('input');box.type='checkbox';box.id='media-setting-'+field.key;box.checked=field.value;
    box.addEventListener('change',()=>{writePrefs({[field.key]:box.checked});renderSettings()});
    wrap.append(box);
   }else{
    const input=node('input');input.type='text';input.id='media-setting-'+field.key;input.value=field.value;input.dir='ltr';
    input.addEventListener('change',()=>{writePrefs({[field.key]:input.value});renderSettings()});
    wrap.append(input);
    if(field.hint)wrap.append(node('small','obd-settings-note',field.hint));
   }
   form.append(wrap);
  }
  host.append(form);
  const list=node('ul','obd-alert-list');
  for(const line of absentSettings(lang())){
   const item=node('li','obd-alert-row');item.dataset.kind='note';
   const row=node('div','obd-alert-head');row.append(node('strong','',line));
   item.append(row);list.append(item);
  }
  host.append(list);
 }
 function renderDiagnostics(){
  const host=doc.getElementById('media-diagnostics');
  if(!host)return;
  const view=diagnosticsView({supported:Boolean(root.Capacitor?.isNativePlatform?.()&&root.TablohDriveNative?.plugin?.('TablohDrive')?.mediaSessions),
   session:root.TablohMediaCenterSession||null,prefs:readPrefs(),lastError:root.TablohMediaLastError||null,
   localSrc:Boolean(doc.getElementById('mediaPlayer')?.getAttribute('src'))},lang());
  host.replaceChildren();
  const list=node('dl','obd-report-type-rows');
  for(const row of view.rows){
   const line=node('div');line.append(node('dt','',row.label),node('dd','',String(row.value)));list.append(line);
  }
  const status=node('p','obd-settings-note',say('حالة الوسائط','Media state'));
  status.id='media-diagnostics-state';status.setAttribute('role','status');
  host.append(status,list);
  const copy=node('button','obd-button obd-quiet',say('انسخ الملخص التقني','Copy technical summary'));
  copy.type='button';copy.id='media-diagnostics-copy';
  copy.addEventListener('click',async()=>{
   try{await root.navigator.clipboard.writeText(technicalSummary(view,lang()));status.textContent=say('تم نسخ الملخص.','Summary copied.')}
   catch{status.textContent=say('النسخ غير متاح هنا.','Copy is unavailable here.')}
  });
  host.append(copy);
 }
 doc.addEventListener('DOMContentLoaded',()=>{renderSettings();renderDiagnostics()});
 root.addEventListener('tabloh-media-session',()=>{renderDiagnostics()});
})(typeof globalThis!=='undefined'?globalThis:this);
