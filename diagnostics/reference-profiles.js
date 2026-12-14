/* Local, inert reference profile index. No adapter, ECU, vehicle or network access. */
(function(root){
 'use strict';
 const MAX_BYTES=2*1024*1024,MAX_ROWS=5000,PAGE=24;
 const keys=['brand','definitionCount','hasInit','name','sourceId','status'];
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
   if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).sort().join('|')!==keys.join('|')||!Number.isSafeInteger(r.sourceId)||r.sourceId<1||ids.has(r.sourceId)||!Number.isSafeInteger(r.definitionCount)||r.definitionCount<0||r.definitionCount>100000||typeof r.hasInit!=='boolean'||r.status!=='review-required')throw Error('invalid-profile');
   ids.add(r.sourceId);
   return Object.freeze({sourceId:r.sourceId,brand:text(r.brand,100),name:text(r.name,1024),definitionCount:r.definitionCount,hasInit:r.hasInit,status:'review-required'});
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
 const by=id=>d.getElementById(id),file=by('reference-profile-file'),q=by('reference-profile-search'),list=by('reference-profile-list'),status=by('reference-profile-status'),prev=by('reference-profile-prev'),next=by('reference-profile-next'),clear=by('reference-profile-clear');
 if(![file,q,list,status,prev,next,clear].every(Boolean))return;
 const tr=(ar,en)=>d.documentElement.lang==='en'?en:ar;
 let rows=[],page=0,epoch=0;
 function render(){
  const result=search(rows,q.value,page);page=result.page;list.replaceChildren();
  status.textContent=rows.length?tr('نتائج البحث: ','Matches: ')+result.total+' / '+rows.length+' · '+tr('صفحة ','Page ')+(page+1)+' / '+result.pages:tr('لم يتم تحميل فهرس محلي.','No local index loaded.');
  for(const r of result.rows){const li=d.createElement('li'),title=d.createElement('bdi'),note=d.createElement('p');title.textContent=r.brand+' — '+r.name;note.textContent=tr('تعريفات مرجعية: ','Reference definitions: ')+r.definitionCount+' · '+tr('غير معتمد للتشغيل','Not approved for operation');li.append(title,note);list.append(li)}
  q.disabled=!rows.length;clear.disabled=!rows.length&&!file.value;prev.disabled=!rows.length||page===0;next.disabled=!rows.length||page+1>=result.pages;
 }
 file.addEventListener('change',async()=>{
  const selected=file.files?.[0],ticket=++epoch;if(!selected)return;
  try{if(selected.size>MAX_BYTES)throw Error('invalid-size');const incoming=parse(await selected.text());if(ticket!==epoch)return;rows=incoming;page=0;q.value='';render();}
  catch{if(ticket!==epoch)return;file.value='';render();status.textContent=tr('الملف غير صالح؛ الفهرس السابق لم يتغير.','Invalid file; the previous index was not changed.');}
 });
 q.addEventListener('input',()=>{page=0;render()});prev.addEventListener('click',()=>{page=Math.max(0,page-1);render()});next.addEventListener('click',()=>{page++;render()});clear.addEventListener('click',()=>{epoch++;rows=[];page=0;file.value='';q.value='';render()});render();
})(typeof globalThis==='object'?globalThis:this);
