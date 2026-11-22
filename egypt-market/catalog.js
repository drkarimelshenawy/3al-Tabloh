/* Research-only catalog status viewer. Never writes user/app state or auto-generates schedules. */
(function(root){'use strict';
 const SCHEMA='egypt-market-research-preview/1',LIMIT=40;
 const normal=s=>String(s??'').normalize('NFKC').toLocaleLowerCase().replace(/[\u064b-\u065f\u0670]/g,'').replace(/أ|إ|آ/g,'ا').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
 function isSafeUrl(value){if(value===null)return true;if(typeof value!=='string'||value.includes('\\'))return false;
   try{const u=new URL(value);return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password&&!u.hash;}
   catch{return false}
 }
 function validate(catalog){
  if(!catalog||catalog.schema!==SCHEMA||
     catalog.publication_safety!=='RESEARCH_METADATA_ONLY_NOT_OFFICIAL_VEHICLE_FITMENT_OR_MAINTENANCE_APPROVAL'||
     !Array.isArray(catalog.models)||catalog.models.length!==300||
     catalog.summary?.model_names!==300||catalog.summary?.makes!==55||
     catalog.summary?.year_2025!==9||catalog.summary?.year_2026!==33||
     catalog.summary?.year_pending_or_out_of_scope!==258||
     catalog.summary?.approved_oem_maintenance_schedules!==0||
     catalog.summary?.automated_oem_reminders!==0||
     catalog.notes?.no_oem_reminders_authorized!==true)throw Error('invalid-research-snapshot');
  const ids=new Set(),brands=new Set();let y25=0,y26=0,ynone=0;
  for(const m of catalog.models){
   if(!m||typeof m.id!=='string'||!m.id||ids.has(m.id)||
      typeof m.make!=='string'||!m.make||typeof m.model!=='string'||!m.model||
      m.market!=='EG'||![null,2025,2026].includes(m.model_year)||
      m.approved_for_reminders!==false||
      m.exact_owner_manual_variant_fitment!==false||
      m.exact_maintenance_schedule_variant_fitment!==false ||
      !['official_market_source','model_year_evidence','owner_manual_or_portal_candidate','maintenance_schedule_candidate']
         .every(k=>isSafeUrl(m[k])))throw Error('unsafe-research-row');
   ids.add(m.id);brands.add(m.make);
   if(m.model_year===2025)y25++;else if(m.model_year===2026)y26++;else ynone++;
  }
  if(brands.size!==55||y25!==9||y26!==33||ynone!==258)throw Error('research-count-mismatch');
  return catalog;
 }
 function filter(catalog,{search='',make='',year='all'}={}){
  const q=normal(search);
  return catalog.models.filter(m=>(!make||m.make===make)&&
   (year==='all'||year==='unproven'&&m.model_year===null||String(m.model_year)===year)&&
   (!q||normal(m.make+' '+m.model).includes(q)||
    normal(m.model+' '+m.make).includes(q)));
 }
 const byText=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;return e;};
 function badge(label,cls=''){return byText('span','tag '+cls,label);}
 function anchor(label,url){
  if(!isSafeUrl(url)||!url)return null;
  const a=byText('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
  return a;
 }
 function renderCard(model){
  const box=document.createElement('article');box.className='item';
  box.append(byText('h3','',model.make+' — '+model.model));
  const tags=byText('div','meta','');
  tags.append(badge(model.model_year?'موديل '+model.model_year+' حسب المصدر':'سنة الموديل غير مثبتة',model.model_year?'year':''));
  tags.append(badge(model.maintenance_schedule_candidate?'رابط صيانة مرشح':'بدون جدول صيانة مطابق'));
  box.append(tags);
  box.append(byText('p','', 'حالة الاعتماد: لا يوجد دليل كافٍ لمطابقة سنة الموديل والمحرك والفتيس مع جدول صيانة معتمد؛ التذكيرات الرسمية غير مفعلة.'));
  const links=byText('div','links','');
  for(const [label,u] of [
   ['صفحة الشركة',model.official_market_source],
   ['مصدر إثبات السنة',model.model_year?model.model_year_evidence:null],
   ['رابط دليل أو بوابة — غير معتمد',model.owner_manual_or_portal_candidate],
   ['جدول صيانة مرشح — غير معتمد',model.maintenance_schedule_candidate]
  ]){const a=anchor(label,u);if(a && ![...links.children].some(x=>x.href===a.href))links.append(a);}
  if(!links.children.length)links.append(byText('span','muted','لا توجد روابط رسمية مسجلة'));
  box.append(links);return box;
 }
 async function init(){
  const results=document.getElementById('results');
  if(!results)return;
  const count=document.getElementById('resultCount'),make=document.getElementById('make'),year=document.getElementById('year'),search=document.getElementById('search'),more=document.getElementById('more');
  try{
   const response=await fetch('../assets/egypt-market-research-v1.json?v=1',{cache:'no-store'});
   if(!response.ok)throw Error('HTTP '+response.status);
   const data=validate(await response.json());
   document.getElementById('brands').textContent=String(data.summary.makes);
   document.getElementById('models').textContent=String(data.summary.model_names);
   document.getElementById('years').textContent=String(data.summary.year_2025+data.summary.year_2026);
   document.getElementById('approved').textContent='0';
   for(const name of [...new Set(data.models.map(x=>x.make))].sort((a,b)=>a.localeCompare(b,'en'))){
    const opt=document.createElement('option');opt.value=name;opt.textContent=name;make.append(opt);
   }
   let visible=LIMIT,rows=[];
   const draw=()=>{
    rows=filter(data,{search:search.value,make:make.value,year:year.value});
    count.textContent=rows.length+' نتيجة';
    results.replaceChildren(...rows.slice(0,visible).map(renderCard));
    if(!rows.length)results.append(byText('p','muted','لا توجد سيارات تطابق البحث.'));
    more.hidden=rows.length<=visible;
   };
   const changed=()=>{visible=LIMIT;draw();};
   search.addEventListener('input',changed);make.addEventListener('change',changed);year.addEventListener('change',changed);
   more.addEventListener('click',()=>{visible+=LIMIT;draw();});
   draw();
  }catch(e){
   count.textContent='تعذر تحميل البيانات';
   results.replaceChildren(byText('p','error','لم نتمكن من التحقق من فهرس السيارات. لم تُعرض بيانات غير موثوقة. جرّب إعادة التحميل أو التحقق من الاتصال.'));
   more.hidden=true;
  }
 }
 const api={validate,filter,isSafeUrl,normal};
 root.TablohEgyptResearch=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
