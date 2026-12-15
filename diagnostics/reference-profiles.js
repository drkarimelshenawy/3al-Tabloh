/* Local, inert reference profile index. No adapter, ECU, vehicle or network access. */
(function(root){
 'use strict';
 const MAX_BYTES=2*1024*1024,MAX_ROWS=5000,PAGE=24;
 const keys=['brand','definitionCount','hasInit','name','sourceId','status'];
 const sensors=Object.freeze({
  'engine-rpm':['دورات المحرك','Engine RPM'], 'vehicle-speed':['سرعة المركبة','Vehicle speed'],
  'coolant-temp':['حرارة سائل التبريد','Coolant temperature'], 'oil-temp':['حرارة زيت المحرك','Engine oil temperature'],
  'intake-temp':['حرارة هواء السحب','Intake air temperature'], 'fuel-level':['مستوى الوقود','Fuel level'],
  'fuel-temp':['حرارة الوقود','Fuel temperature'], 'battery-voltage':['الجهد الكهربائي','Voltage'],
  'odometer':['عداد المسافة','Odometer'], 'transmission-temp':['حرارة زيت ناقل الحركة','Transmission fluid temperature'],
  'throttle-position':['موضع الخانق','Throttle position']
 });
 const rowKeys=r=>Object.keys(r).filter(k=>k!=='sensorLabels').sort().join('|')===keys.join('|');
 function parseSensors(r){
  if(!Object.hasOwn(r,'sensorLabels'))return Object.freeze([]);
  const labels=r.sensorLabels;
  if(!Array.isArray(labels)||labels.length>Object.keys(sensors).length||new Set(labels).size!==labels.length||
    !labels.every(k=>typeof k==='string'&&Object.hasOwn(sensors,k)))throw Error('invalid-sensor-labels');
  return Object.freeze([...labels]);
 }

 const text=(v,max)=>{
  if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v))throw Error('invalid-label');
  const s=v.replace(/\s+/gu,' ').trim();if(!s)throw Error('invalid-label');return s;
 };
 const fold=v=>v.normalize('NFKC').toLowerCase().replace(/[\u0640\u064b-\u065f]/gu,'').replace(/[أإآ]/gu,'ا').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 function parse(raw){
  if(typeof raw!=='string'||raw.length>MAX_BYTES)throw Error('invalid-size');
  const rows=JSON.parse(raw);
  if(!Array.isArray(rows)||!rows.length||rows.length>MAX_ROWS)throw Error('invalid-index');
  const ids=new Set();
  return Object.freeze(rows.map(r=>{
   if(!r||typeof r!=='object'||Array.isArray(r)||!rowKeys(r)||!Number.isSafeInteger(r.sourceId)||r.sourceId<1||ids.has(r.sourceId)||!Number.isSafeInteger(r.definitionCount)||r.definitionCount<0||r.definitionCount>100000||typeof r.hasInit!=='boolean'||r.status!=='review-required')throw Error('invalid-profile');
   ids.add(r.sourceId);
   return Object.freeze({sourceId:r.sourceId,brand:text(r.brand,100),name:text(r.name,1024),definitionCount:r.definitionCount,hasInit:r.hasInit,status:'review-required',sensorLabels:parseSensors(r)});
  }));
 }
 function search(rows,query='',page=0){
  if(!Array.isArray(rows)||typeof query!=='string'||query.length>100||!Number.isSafeInteger(page)||page<0)throw Error('invalid-search');
  const queryKey=fold(query),words=queryKey.split(' ').filter(Boolean);
  const ranked=rows.flatMap((row,order)=>{
   if(!words.length)return [{row,order,rank:0}];
   const make=fold(row.brand),model=fold(row.name),key=make+' '+model;
   if(!words.every(word=>key.includes(word)))return [];
   const allWords=new Set(key.split(' '));
   // Exact text lifts the result only; it never proves vehicle fitment or protocol compatibility.
   const rank=[model,key,make].includes(queryKey)?3:words.every(word=>allWords.has(word))?2:
    key.includes(queryKey)?1:0;
   return [{row,rank,order}];
  }).sort((a,b)=>b.rank-a.rank||a.order-b.order);
  const last=Math.max(0,Math.ceil(ranked.length/PAGE)-1);page=Math.min(page,last);
  return {total:ranked.length,page,pages:last+1,rows:ranked.slice(page*PAGE,(page+1)*PAGE).map(item=>item.row)};
 }
 const api=Object.freeze({parse,search,MAX_BYTES,PAGE});
 if(typeof module==='object'&&module.exports){module.exports=api;return}
 const d=root.document;if(!d)return;
 const by=id=>d.getElementById(id),file=by('reference-profile-file'),q=by('reference-profile-search'),list=by('reference-profile-list'),status=by('reference-profile-status'),prev=by('reference-profile-prev'),next=by('reference-profile-next'),clear=by('reference-profile-clear'),bundled=by('reference-profile-bundled');
 if(![file,q,list,status,prev,next,clear].every(Boolean))return;
 const tr=(ar,en)=>d.documentElement.lang==='en'?en:ar;
 let rows=[],page=0,epoch=0,source='',loading=false;
 function accept(incoming,origin){rows=incoming;source=origin;page=0;q.value='';render();}
 function render(){
  const result=search(rows,q.value,page);page=result.page;list.replaceChildren();
  status.textContent=rows.length?(source==='carmate'?'CarMate · ':'')+tr('نتائج البحث: ','Matches: ')+result.total+' / '+rows.length+' · '+tr('صفحة ','Page ')+(page+1)+' / '+result.pages:tr('لم يتم تحميل فهرس محلي.','No local index loaded.');
  for(const r of result.rows){const li=d.createElement('li'),title=d.createElement('bdi'),note=d.createElement('p');title.textContent=r.brand+' — '+r.name;note.textContent=tr('تعريفات مرجعية: ','Reference definitions: ')+r.definitionCount+' · '+tr('غير معتمد للتشغيل','Not approved for operation');li.append(title,note);if(r.sensorLabels.length){const labels=d.createElement('p');labels.textContent=tr('مسميات حساسات في المرجع: ','Sensor labels in reference: ')+r.sensorLabels.map(k=>tr(...sensors[k])).join(tr('، ', ', '));li.append(labels)}list.append(li)}
  q.disabled=!rows.length;clear.disabled=!rows.length&&!file.value&&!loading;prev.disabled=!rows.length||page===0;next.disabled=!rows.length||page+1>=result.pages;
 }
 file.addEventListener('change',async()=>{
  const selected=file.files?.[0];if(!selected)return;const ticket=++epoch;loading=true;render();
  try{if(selected.size>MAX_BYTES)throw Error('invalid-size');const incoming=parse(await selected.text());if(ticket!==epoch)return;loading=false;accept(incoming,'file');}
  catch{if(ticket!==epoch)return;loading=false;file.value='';render();status.textContent=tr('الملف غير صالح؛ الفهرس السابق لم يتغير.','Invalid file; the previous index was not changed.');}
 });
 bundled?.addEventListener('click',async()=>{
  const ticket=++epoch;loading=true;render();
  status.textContent=tr('جاري تحميل مرجع CarMate…','Loading CarMate reference…');
  try{
   const response=await root.fetch('./carmate-vehicle-reference.json',{mode:'same-origin',redirect:'error'});
   if(!response.ok)throw Error('reference-unavailable');
   const incoming=parse(await response.text());if(ticket!==epoch)return;
   loading=false;file.value='';accept(incoming,'carmate');
  }catch{if(ticket!==epoch)return;loading=false;render();
   status.textContent=tr('تعذّر تحميل مرجع CarMate؛ الفهرس السابق لم يتغير.','Could not load CarMate; previous index unchanged.');}
 });
 q.addEventListener('input',()=>{page=0;render()});prev.addEventListener('click',()=>{page=Math.max(0,page-1);render()});next.addEventListener('click',()=>{page++;render()});clear.addEventListener('click',()=>{epoch++;loading=false;rows=[];source='';page=0;file.value='';q.value='';render()});render();
})(typeof globalThis==='object'?globalThis:this);
