/* Research-only catalog status viewer. Never writes user/app state or auto-generates schedules. */
(function(root){'use strict';
 const SCHEMA='egypt-market-research-preview/1',LIMIT=40;
 const normal=s=>String(s??'').normalize('NFKD').toLocaleLowerCase()
  .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g,'')
  .replace(/[أإآٱ]/g,'ا').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/ى/g,'ي').replace(/ة/g,'ه')
  .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632))
  .replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776))
  .replace(/[^a-z0-9\u0621-\u064a]+/g,' ').trim();
 const carModelAliases=Object.freeze({
  elantra:'النترا',accent:'اكسنت',corolla:'كورولا',civic:'سيفيك',sunny:'صني',
  duster:'داستر',captiva:'كابتيفا',swift:'سويفت',sportage:'سبورتاج',
  tiggo:'تيجو',octavia:'اوكتافيا|اكتافيا',logan:'لوجان',cerato:'سيراتو',
  fortuner:'فورتشنر',kardian:'كارديان',megane:'ميجان',tucson:'توسان',pro:'برو',max:'ماكس',hybrid:'هايبرد'
 });
 function aliasIndex(carCatalog){
  const map=Object.create(null);
  if(!Array.isArray(carCatalog))return map;
  for(const m of carCatalog){
   if(typeof m?.en==='string'&&typeof m?.ar==='string'&&m.en.length<90&&m.ar.length<90&&m.en&&m.ar)
     map[normal(m.en)]=m.ar;
  }
  return map;
 }
 function searchText(row,brands){
  const en=normal(row.make+' '+row.model+' '+(row.model_year||''));
  const words=' '+en+' ',add=[];
  const brandAr=brands?.[normal(row.make)];if(brandAr)add.push(brandAr);
  for(const [model,ar] of Object.entries(carModelAliases))
   if(words.includes(' '+model+' '))add.push(...ar.split('|'));
  return normal(en+' '+add.join(' '));
 }
 function exactRank(row,q,brands){
  if(!q)return 0;
  if([row.model,...(carModelAliases[normal(row.model)]||'').split('|')].some(x=>x&&normal(x)===q))return 0;
  if(normal(row.make)===q||normal(brands?.[normal(row.make)])===q)return 1;
  const hay=searchText(row,brands);
  return hay.startsWith(q)||hay.includes(' '+q)?2:3;
 }
 const alpha=new Intl.Collator('ar',{numeric:true,sensitivity:'base'});
 function modelOrder(a,b,brands){
  const aa=brands?.[normal(a.make)]||a.make,bb=brands?.[normal(b.make)]||b.make;
  return alpha.compare(aa,bb)||alpha.compare(a.model,b.model)||
   (Number(b.model_year||0)-Number(a.model_year||0));
 }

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
 function filter(catalog,{search='',make='',year='all',brandAliases=null}={}){
  const q=normal(search),terms=q?q.split(' '):[];
  return catalog.models.filter(m=>(!make||m.make===make)&&
   (year==='all'||year==='unproven'&&m.model_year===null||String(m.model_year)===year)&&
   terms.every(term=>searchText(m,brandAliases).includes(term)))
    .sort((a,b)=>(q?exactRank(a,q,brandAliases)-exactRank(b,q,brandAliases):0)||
     modelOrder(a,b,brandAliases));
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
   // Public canonical car makes supply up to 88 bilingual brand labels. This
   // auxiliary lookup must never approve unverified Egypt research records.
   let brandAliases=Object.create(null);
   try{
    const brands=await fetch('../assets/car-catalog.json?v=0.9.10.1');
    if(brands.ok)brandAliases=aliasIndex(await brands.json());
   }catch(_){/* The English-only research directory stays usable offline. */}
   document.getElementById('brands').textContent=String(data.summary.makes);
   document.getElementById('models').textContent=String(data.summary.model_names);
   document.getElementById('years').textContent=String(data.summary.year_2025+data.summary.year_2026);
   document.getElementById('approved').textContent='0';
   for(const name of [...new Set(data.models.map(x=>x.make))].sort((a,b)=>
     alpha.compare(brandAliases[normal(a)]||a,brandAliases[normal(b)]||b))){
    const opt=document.createElement('option');opt.value=name;
    const label=brandAliases[normal(name)];
    opt.textContent=label&&normal(label)!==normal(name)?label+' / '+name:name;
    make.append(opt);
   }
   let visible=LIMIT,rows=[];
   const draw=()=>{
    rows=filter(data,{search:search.value,make:make.value,year:year.value,brandAliases});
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
 const api={validate,filter,isSafeUrl,normal,aliasIndex,searchText};
 root.TablohEgyptResearch=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
