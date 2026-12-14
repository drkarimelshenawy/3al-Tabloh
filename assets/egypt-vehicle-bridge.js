/* Safe Egypt research catalog bridge: select a make/model, never auto-approve manufacturer schedules. */
(function(root){
'use strict';
const SCHEMA='egypt-market-research-preview/1',SOURCE='assets/egypt-market-research-v1.json?v=1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
function safeUrl(url){
 if(url===null)return true;
 if(typeof url!=='string'||url.includes('\\'))return false;
 try{const x=new URL(url);return x.protocol==='https:'&&!!x.hostname&&!x.username&&!x.password&&!x.hash;}catch{return false}
}
function validate(data){
 if(!data||data.schema!==SCHEMA||
    data.publication_safety!=='RESEARCH_METADATA_ONLY_NOT_OFFICIAL_VEHICLE_FITMENT_OR_MAINTENANCE_APPROVAL'||
    !Array.isArray(data.models)||data.models.length!==300||data.summary?.model_names!==300||
    data.summary?.makes!==55||data.summary?.year_2025!==9||data.summary?.year_2026!==33||
    data.summary?.year_pending_or_out_of_scope!==258||
    data.summary?.approved_oem_maintenance_schedules!==0||
    data.summary?.automated_oem_reminders!==0||data.notes?.no_oem_reminders_authorized!==true)throw Error('egypt-research-not-safe');
 const ids=new Set(),makes=new Set();let y25=0,y26=0,other=0;
 for(const row of data.models){
  if(!row||typeof row.id!=='string'||!/^eg-[a-zA-Z0-9-]{1,180}$/.test(row.id)||ids.has(row.id)||
     typeof row.make!=='string'||!row.make||typeof row.model!=='string'||!row.model||
     row.market!=='EG'||![2025,2026,null].includes(row.model_year)||
     row.approved_for_reminders!==false||row.exact_owner_manual_variant_fitment!==false||
     row.exact_maintenance_schedule_variant_fitment!==false ||
     !['official_market_source','model_year_evidence','owner_manual_or_portal_candidate','maintenance_schedule_candidate'].every(k=>safeUrl(row[k])))throw Error('egypt-row-not-safe');
  ids.add(row.id);makes.add(row.make);
  if(row.model_year===2025)y25++;else if(row.model_year===2026)y26++;else other++;
 }
 if(makes.size!==55||y25!==9||y26!==33||other!==258)throw Error('egypt-research-count-drift');
 return data;
}
let cached=null,inflight=null;
async function load(){
 if(cached)return cached;
 if(!inflight)inflight=fetch(SOURCE,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('egypt-research-unavailable');return r.json()}).then(data=>(cached=validate(data))).catch(err=>{inflight=null;throw err});
 return inflight;
}
function makeKey(value){const key=norm(value).replace(/[^\p{L}\p{N}]/gu,'');return ['kgm','kgmobility','ssangyong','سانجيونج','سانغيونغ','كيجيام','كيجيامسانجيونج'].includes(key)?'kgm':norm(value)}
function selectedFor(data,vehicle,{allowUnselected=false}={}){
 const make=makeKey(vehicle?.make),model=norm(vehicle?.model),year=Number(vehicle?.year);
 if(String(vehicle?.market)!=='EG'||!make||!model||!Number.isSafeInteger(year))return null;
 const target=vehicle?.egyptResearchId;
 if(target){
  const row=data.models.find(x=>x.id===target);
  return row&&makeKey(row.make)===make&&norm(row.model)===model&&
   (row.model_year===null||row.model_year===year)?row:null;
 }
 if(!allowUnselected)return null;
 const possibilities=data.models.filter(x=>makeKey(x.make)===make&&norm(x.model)===model&&x.model_year===year);
 return possibilities.length===1?possibilities[0]:null;
}
function statusText(row,lang='ar',explicit=false){
 const ar=lang==='ar';
 if(!row)return ar?'لم تتم مطابقة السيارة مع دليل مصر؛ الصيانة الذكية تقديرية وغير معتمدة.':'Not linked to Egypt market directory; smart maintenance is estimated and unapproved.';
 const yr=row.model_year===null?(ar?'سنة الموديل غير مثبتة':'Model year not proven'):(ar?'سنة الموديل مرصودة من مصدر مصري':'Model year appears in Egypt source');
 return ar?
  (explicit?'مختارة من دليل سيارات مصر':'تطابق اسم وسنة فقط')+' · '+yr+' · جدول المصنع غير معتمد لهذا المحرك/الفتيس':
  (explicit?'Selected from Egypt car directory':'Name/year match only')+' · '+yr+' · No exact manufacturer service schedule approved';
}
async function status(vehicle,lang='ar'){
 const data=await load(),row=selectedFor(data,vehicle,{allowUnselected:true});
 return {row,explicit:!!row&&row.id===vehicle?.egyptResearchId,
   label:statusText(row,lang,!!row&&row.id===vehicle?.egyptResearchId),
   manufacturerScheduleApproved:false};
}
function sourceLink(row){
 return row?.official_market_source&&safeUrl(row.official_market_source)?row.official_market_source:null;
}
function bindForm(form,lang='ar',prior=''){
 const make=form?.querySelector('[name="make"]'),model=form?.querySelector('[name="model"]'),year=form?.querySelector('[name="year"]'),market=form?.querySelector('[name="market"]');
 if(!make||!model||!year||!market||typeof document==='undefined')return false;
 root.TablohLocalVehicleCatalog?.bindForm(form,lang);
 const ar=lang==='ar',tr=(a,b)=>ar?a:b;
 let field=form.querySelector('[name="egyptResearchId"]');
 if(!field){field=document.createElement('input');field.type='hidden';field.name='egyptResearchId';form.append(field)}
 field.value=/^eg-[a-zA-Z0-9-]{1,180}$/.test(prior)?prior:'';
 const launch=document.createElement('button');launch.type='button';launch.className='egypt-bridge-open';
 const title=document.createElement('strong'),detail=document.createElement('small');
 title.textContent=tr('اختيار من دليل السيارات المصرية','Choose from Egyptian car directory');
 detail.textContent=tr('جاري تجهيز المصدر المحلي…','Loading local source…');
 launch.append(title,detail);launch.disabled=true;
 const host=make.closest('label');if(host)host.before(launch);else form.prepend(launch);
 const statusEl=document.createElement('p');statusEl.className='egypt-bridge-status';
 launch.after(statusEl);
 let records=null;
 const message=()=>{const found=records?selectedFor(records,{make:make.value,model:model.value,year:year.value,market:market.value,egyptResearchId:field.value}):null;
  if(field.value&&records&&!found)field.value='';
  statusEl.textContent=statusText(found,lang,!!found&&!!field.value);
 };
 for(const inp of [make,model,year,market])for(const event of ['input','change'])inp.addEventListener(event,message);
 message();
 load().then(async data=>{
  if(!launch.isConnected)return;
  // Reuse canonical brand names and model aliases from the car picker. The
  // research row identifiers/fitment claims are never translated or mutated.
  let allMakes=[];
  try{allMakes=await root.TablohSmart?.catalog?.()||[];}catch(_){}
  if(!launch.isConnected)return;
  const aliases=new Map(allMakes.filter(x=>typeof x?.en==='string'&&typeof x?.ar==='string')
   .map(x=>[norm(x.en),x.ar]));
  const collator=new Intl.Collator('ar',{numeric:true,sensitivity:'base'});
  const rowSearch=(row,q)=>{
    if(!q.trim())return true;
    const fields=[row.make,row.model,String(row.model_year||''),aliases.get(norm(row.make))||''];
    return root.TablohSmart?.catalogMatches
      ?root.TablohSmart.catalogMatches(q,...fields)
      :norm(fields.join(' ')).includes(norm(q));
  };
  const rowOrder=(a,b)=>collator.compare(aliases.get(norm(a.make))||a.make,aliases.get(norm(b.make))||b.make)
   ||collator.compare(a.model,b.model)||(Number(b.model_year||0)-Number(a.model_year||0));
  records=data;launch.disabled=false;
  detail.textContent=tr('300 موديل · 55 ماركة · بيانات مصدرية غير معتمدة للصيانة','300 models · 55 makes · research-only service evidence');
  message();
  launch.onclick=()=>{
   const overlay=document.createElement('div');overlay.className='car-catalog-overlay egypt-bridge-overlay';
   // Only constant, authored HTML is injected. Data from GitHub is rendered via textContent below.
   overlay.innerHTML='<div class="car-catalog-shade"></div><section class="car-catalog-sheet" role="dialog" aria-modal="true" aria-label="'+tr('دليل سيارات مصر','Egypt car directory')+'"><header class="car-catalog-head"><h2>'+tr('اختيار سيارة من مصر','Choose an Egypt market car')+'</h2><button type="button" data-close class="car-catalog-close" aria-label="'+tr('إغلاق','Close')+'">×</button></header><label class="car-catalog-search">'+tr('بحث بالماركة أو الموديل','Search make or model')+'<input type="search" data-search></label><label class="egypt-bridge-year">'+tr('السنة المثبتة','Verified year')+'<select data-year><option value="all">'+tr('الكل','All')+'</option><option value="2026">2026</option><option value="2025">2025</option><option value="unproven">'+tr('غير مثبتة','Unproven')+'</option></select></label><p data-count></p><div class="car-catalog-results" data-list role="list"></div><footer><small>'+tr('اختيار الموديل لا يعتمد أي جدول صيانة. يمكنك تعديل البيانات يدويًا.','Selecting a model never authorizes a service schedule. Manual edits stay available.')+'</small></footer></section>';
   document.body.appendChild(overlay);
   const search=overlay.querySelector('[data-search]'),yr=overlay.querySelector('[data-year]'),list=overlay.querySelector('[data-list]'),count=overlay.querySelector('[data-count]');
   const previous=document.body.style.overflow;document.body.style.overflow='hidden';
   const key=e=>{if(e.key==='Escape')close()};
   function close(){document.body.style.overflow=previous;document.removeEventListener('keydown',key);overlay.remove();launch.focus()}
   overlay.querySelector('[data-close]').onclick=close;
   overlay.querySelector('.car-catalog-shade').onclick=close;
   document.addEventListener('keydown',key);
   const draw=()=>{
    const q=search.value,v=yr.value;
    const results=data.models.filter(row=>(v==='all'||v==='unproven'&&row.model_year===null||String(row.model_year)===v)
       &&rowSearch(row,q)).sort(rowOrder);
    count.textContent=results.length+' '+tr('نتيجة (عرض أول 80)','results (first 80 shown)');
    list.replaceChildren();
    for(const row of results.slice(0,80)){
     const item=document.createElement('button');item.type='button';item.className='car-catalog-result';
     const name=document.createElement('strong');name.textContent=row.make+' — '+row.model;
     const info=document.createElement('small');info.textContent=(row.model_year||tr('سنة غير مثبتة','Unknown year'))+' · '+tr('بيانات بحثية — لا جدول معتمد','Research only — no approved schedule');
     item.append(name,info);item.onclick=()=>{
      make.value=row.make;model.value=row.model;market.value='EG';
      if(row.model_year!==null)year.value=String(row.model_year);
      for(const input of [make,model,year,market])input.dispatchEvent(new Event('input',{bubbles:true}));
      field.value=row.id;message();close();
     };
     list.append(item);
    }
    if(!results.length){const no=document.createElement('p');no.textContent=tr('لا توجد نتائج. أدخل سيارتك يدويًا.','No results. Enter your car manually.');list.append(no)}
   };
   search.addEventListener('input',draw);yr.addEventListener('change',draw);draw();search.focus();
  };
 }).catch(()=>{if(!launch.isConnected)return;launch.disabled=true;detail.textContent=tr('الدليل غير متاح الآن؛ أدخل بيانات السيارة يدويًا','Directory unavailable — manual input still works');statusEl.textContent=statusText(null,lang)});
 return true;
}
const api=Object.freeze({validate,load,selectedFor,statusText,status,safeUrl,sourceLink,bindForm});
root.TablohEgyptBridge=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
