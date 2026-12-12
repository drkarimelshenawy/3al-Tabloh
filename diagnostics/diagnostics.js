/* Smart Diagnostics center. Catalog results are local reference data, not an ECU scan. */
(function(){'use strict';
const el=id=>document.getElementById(id);
const page=el('smart-obd'),form=el('obd-search'),input=el('q'),clear=el('clear'),list=el('results-list'),count=el('count'),status=el('copy-status'),source=el('source-status'),examples=el('obd-examples'),vehicle=el('obd-active-vehicle');
if(!page||!form||!input||!list||!count||!status||!source||!vehicle)return;
const filters=[...form.querySelectorAll('[data-system]')];
const core=globalThis.TablohDiagnostics,connection=el('obd-connection-state');
let connectionState='unknown',connectionRead=0;
function refreshConnectionLabel(){
 if(!connection)return;
 const labels={
  loading:t('جارٍ التحقق…','Checking…'),
  connected:t('المحوّل متصل','Adapter connected'),
  disconnected:t('المحوّل غير متصل','Adapter not connected'),
  web:t('الاتصال من تطبيق Android','Connection in the Android app'),
  unknown:t('يُعرض في شاشة الفحص','Shown on the live scan screen')
 };
 connection.textContent=labels[connectionState];connection.dataset.state=connectionState;
}
async function readConnection(){
 if(!connection)return;
 const ticket=++connectionRead;
 let cap=globalThis.Capacitor;
 try{if(!cap?.isNativePlatform?.()&&parent!==window&&parent.location.origin===location.origin)cap=parent.Capacitor}catch{}
 if(!cap?.isNativePlatform?.()){connectionState='web';refreshConnectionLabel();return}
 const names=['TablohObdWifi','TablohObdSerial','TablohObdBle'].filter(name=>cap.isPluginAvailable?.(name)===true);
 if(!names.length){connectionState='unknown';refreshConnectionLabel();return}
 connectionState='loading';refreshConnectionLabel();
 let timer;
 const statuses=await Promise.race([
  Promise.allSettled(names.map(async name=>{
   const plugin=cap.Plugins?.[name]||cap.registerPlugin?.(name),info=await plugin?.connectionStatus?.();
   return typeof info?.connected==='boolean'?info.connected:null;
  })),
  new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2400)})
 ]).finally(()=>clearTimeout(timer));
 if(ticket!==connectionRead)return;
 if(!statuses){connectionState='unknown';refreshConnectionLabel();return}
 connectionState=statuses.some(r=>r.status==='fulfilled'&&r.value===true)?'connected':statuses.every(r=>r.status==='fulfilled'&&r.value===false)?'disconnected':'unknown';
 refreshConnectionLabel();
}
let entries=null,selected='all',delay=null,loadState='idle',activeLabel='',activeState='loading',vehicleRead=0,feedback='';
const locale=()=>document.documentElement.lang==='en'?'en':'ar';
const t=(ar,en)=>locale()==='ar'?ar:en;
const node=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;};
const number=value=>Number(value).toLocaleString(t('ar-EG','en-US'));
function updateStatic(){
 const lang=locale();
 document.title=t('التشخيص والصيانة الذكية | ع التابلوه','Smart Diagnostics & Service | 3al-Tabloh');
 for(const element of page.querySelectorAll('[data-ar][data-en]')){
  if(element===vehicle||element.closest('#smart-obd-report-hub'))continue;
  element.textContent=element.dataset[lang];
 }
 for(const element of page.querySelectorAll('[data-label-ar][data-label-en]'))element.setAttribute('aria-label',lang==='ar'?element.dataset.labelAr:element.dataset.labelEn);
 input.placeholder=lang==='ar'?input.dataset.placeholderAr:input.dataset.placeholderEn;
}
function updateVehicle(){
 const messages={
  loading:t('جارٍ قراءة الجراج…','Checking your garage…'),
  empty:t('لم تُحدد مركبة بعد','No vehicle selected'),
  unknown:t('تعذر قراءة المركبة النشطة','Active vehicle unavailable')
 };
 vehicle.textContent=activeLabel||messages[activeState];
}
function empty(message,retry){
 const p=node('p','empty',message);
 if(retry){
  const action=node('button','obd-button obd-quiet',t('إعادة المحاولة','Retry'));
  action.type='button';action.addEventListener('click',()=>void loadCatalog(true));p.append(action);
 }
 list.replaceChildren(p);
}

function buildDetails(code){
 if(core.hasDetail?.(code)!==true||typeof core.detail!=='function')return null;
 const panel=node('details','obd-result-detail'),summary=node('summary','',t('تفاصيل مرجعية','Reference details')),body=node('div','obd-result-detail-body');
 panel.append(summary,body);let pending=false,shown=false;
 panel.addEventListener('toggle',async()=>{
  if(!panel.open||pending||shown)return;
  pending=true;body.textContent=t('جارٍ تحميل التفاصيل…','Loading details…');
  try{
   const record=await core.detail(code);
   if(!record)throw Error('detail-unavailable');
   body.replaceChildren();
   const arabic=locale()==='ar';
   function addText(label,valueAr,valueEn){
    const useAr=arabic&&typeof valueAr==='string'&&!!valueAr.trim(),value=useAr?valueAr:valueEn;
    if(typeof value!=='string'||!value.trim())return;
    const h=node('h4','',label),p=node('p','',value);p.lang=useAr?'ar':'en';p.dir=useAr?'rtl':'ltr';body.append(h,p);
   }
   function addList(label,valuesAr,valuesEn){
    const useAr=arabic&&Array.isArray(valuesAr)&&valuesAr.length>0,values=useAr?valuesAr:valuesEn;
    if(!Array.isArray(values)||!values.length)return;
    const items=node('ul','');items.lang=useAr?'ar':'en';items.dir=useAr?'rtl':'ltr';
    for(const value of values)if(typeof value==='string'&&value.trim())items.append(node('li','',value));
    if(items.childElementCount)body.append(node('h4','',label),items);
   }
   addText(t('المجال','Area'),record.area?.ar,record.area?.en);
   addText(t('التفسير','Explanation'),record.explanationAr,record.explanationEn);
   addList(t('أسباب محتملة','Possible causes'),record.causesAr,record.causesEn);
   addList(t('خطوات فحص مقترحة من الأسباب','Checks suggested by those causes'),record.checksAr,null);
   addList(t('أعراض محتملة','Possible symptoms'),record.symptomsAr,record.symptomsEn);
   if(Array.isArray(record.related)){
    const codes=record.related.filter(value=>typeof value==='string'&&core.CODE.test(value));
    if(codes.length){const p=node('p','','');const values=node('bdi','',codes.join(' · '));p.append(document.createTextNode(t('أكواد مرتبطة: ','Related codes: ')),values);body.append(p)}
   }
   const provenance=node('p','obd-detail-source',t('OBDex · مرجع عام، وليس تشخيصًا مؤكدًا أو توصية بإصلاح محدد.','OBDex · generic reference, not a confirmed diagnosis or a repair recommendation.'));
   body.append(provenance);shown=true;
  }catch{body.textContent=t('التفاصيل غير متاحة حاليًا. اقفل هذه المجموعة وافتحها تاني للمحاولة.','Details unavailable. Close and reopen this section to retry.')}
  finally{pending=false}
 });
 return panel;
}

function render(){
 const query=input.value.trim();
 examples.hidden=!!query;
 source.hidden=!entries;
 source.textContent=entries?t(number(entries.length)+' وصف محلي · مرجع عام',number(entries.length)+' local descriptions · generic reference'):'';
 if(!query){
  count.textContent=t('جاهز للبحث','Ready to search');
  empty(t('اكتب كود العطل أو جزءًا من وصفه. لا تحتاج إلى توصيل المحوّل.','Enter a fault code or part of its description. No adapter is needed.'));
  return;
 }
 if(query.length<2){count.textContent='';empty(t('اكتب حرفين على الأقل للبحث.','Enter at least two characters.'));return;}
 if(loadState==='error'){count.textContent=t('الفهرس غير متاح','Library unavailable');empty(t('تعذر تحميل فهرس الأكواد المحلي أو التحقق منه.','Could not load or verify the local code library.'),true);return;}
 if(!entries){count.textContent=t('جارٍ التحميل…','Loading…');empty(t('جارٍ فتح مكتبة الأكواد على الجهاز.','Opening the code library on this device.'));return;}
 const {total,items}=core.search(entries,query,selected);
 const frag=document.createDocumentFragment();
 if(!total){
  count.textContent=t('لا توجد نتائج','No results');
  empty(t('لم نجد نتيجة مطابقة. راجع كتابة الكود أو اختر «الكل». عدم وجوده هنا لا ينفي وجود عطل.','No matching description. Check the code or choose All. An unlisted code does not rule out a fault.'));
  return;
 }
 count.textContent=t(number(total)+' نتيجة',number(total)+(total===1?' result':' results'))+(total>items.length?t(' · أول '+number(items.length),' · first '+number(items.length)):'');
 for(const entry of items){
  const card=node('article','result'),head=node('div','result-head'),code=node('code','',entry.code);
  code.dir='ltr';head.append(code,node('span','system-label',core.SYSTEMS[entry.system][locale()]));
  const useArabic=locale()==='ar'&&typeof entry.descriptionAr==='string'&&entry.descriptionAr.trim().length>0;
  const description=node('p','description',useArabic?entry.descriptionAr:entry.description);
  description.lang=useArabic?'ar':'en';description.dir=useArabic?'rtl':'ltr';
  const actions=node('div','result-actions');
  const note=node('small','caveat',locale()==='ar'&&!useArabic?'وصف المصدر بالإنجليزية · مرجعي':t('وصف مرجعي · قد يختلف حسب المركبة','Reference only · may vary by vehicle'));
  const copy=node('button','copy-code obd-button obd-quiet',t('نسخ الكود','Copy code'));
  copy.type='button';copy.setAttribute('aria-label',t('نسخ الكود ','Copy code ')+entry.code);
  copy.addEventListener('click',async()=>{
   try{if(!navigator.clipboard?.writeText)throw Error('clipboard');await navigator.clipboard.writeText(entry.code);feedback=t('تم نسخ ','Copied ')+entry.code}
   catch{feedback=t('تعذر النسخ. الكود: ','Could not copy. Code: ')+entry.code}
   status.textContent=feedback;
  });
  actions.append(note,copy);card.append(head,description,actions);const detail=buildDetails(entry.code);if(detail)card.append(detail);frag.append(card);
 }
 list.replaceChildren(frag);
}
async function loadCatalog(retry=false){
 if(entries||loadState==='loading'||(loadState==='error'&&!retry))return;
 loadState='loading';render();
 try{
  if(!core)throw Error('catalog-missing');
  const result=await fetch('codes.json',{cache:'default',credentials:'same-origin'});
  if(!result.ok)throw Error('load-failed');
  entries=core.prepare(core.validate(await result.json()));
  loadState='ready';
 }catch{loadState='error'}
 render();
}
function updateSearch(){
 status.textContent='';
 render();
 if(input.value.trim().length>=2)void loadCatalog();
}
function filter(value){
 selected=['all','P','B','C','U'].includes(value)?value:'all';
 for(const button of filters)button.setAttribute('aria-pressed',String(button.dataset.system===selected));
 updateSearch();
}
async function readVehicle(){
 const ticket=++vehicleRead;
 const api=globalThis.TablohActiveVehicle;
 if(!api){activeState='unknown';updateVehicle();return;}
 let db;
 try{
  db=await api.open();
  const {active}=await api.list(db);
  if(ticket!==vehicleRead)return;
  activeLabel=active?(String(active.nickname||active.name||active.label||[active.brand||active.make,active.model,active.year].filter(Boolean).join(' ')).trim().slice(0,140)||t('مركبة محددة','Vehicle selected')):'';
  activeState='empty';
 }catch(error){
  if(ticket!==vehicleRead)return;
  activeLabel='';
  activeState=error?.message==='schema-unavailable'||error?.message==='storage-unavailable'?'empty':'unknown';
 }finally{db?.close()}
 if(ticket===vehicleRead)updateVehicle();
}
for(const button of filters)button.addEventListener('click',()=>filter(button.dataset.system));
form.addEventListener('submit',event=>{event.preventDefault();clearTimeout(delay);updateSearch()});
input.addEventListener('input',()=>{clearTimeout(delay);delay=setTimeout(updateSearch,85)});
clear.addEventListener('click',()=>{clearTimeout(delay);input.value='';filter('all');input.focus()});
for(const button of examples.querySelectorAll('[data-example]'))button.addEventListener('click',()=>{input.value=button.dataset.example;filter('all');input.focus()});
try{const query=new URLSearchParams(location.search).get('code')?.trim().toUpperCase();if(query&&core?.CODE.test(query))input.value=query}catch{}
function localize(){updateStatic();updateVehicle();refreshConnectionLabel();status.textContent='';render()}
window.addEventListener('tabloh-active-vehicle',()=>void readVehicle());
window.addEventListener('pageshow',()=>{localize();void readVehicle();void readConnection()});
window.addEventListener('storage',localize);
window.addEventListener('tabloh-obd-view-overview',()=>void readConnection());
new MutationObserver(localize).observe(document.documentElement,{attributeFilter:['lang']});
localize();void readVehicle();void readConnection();updateSearch();
})();
