/* User-imported vehicle labels. Separate from official fitment and existing Garage records. */
(function(root){
'use strict';
const KEY='3al-tabloh:local-vehicle-labels:v1',MAX=256*1024,MAX_ROWS=5000,PAGE=40;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const clean=(v,max=100)=>{
 if(typeof v!=='string'||v.length>max||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v)||!v.trim())throw Error('invalid-label');
 return v.trim();
};
const fold=v=>v.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[\u0640]/gu,'').replace(/[أإآ]/gu,'ا').replace(/ة/gu,'ه').replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const identity=v=>fold(v).replace(/ /g,'');
function parse(raw){
 if(typeof raw!=='string'||raw.length>MAX)throw Error('invalid-size');
 const data=JSON.parse(raw);
 if(!plain(data)||Object.keys(data).sort().join('|')!=='aliases|attribution|makes'||!plain(data.makes)||!plain(data.aliases)||data.attribution!=='launcher-vehicle-attribution.txt')throw Error('invalid-catalog');
 const entries=Object.entries(data.makes);
 if(!entries.length||entries.length>512||Object.keys(data.aliases).length>256)throw Error('invalid-size');
 const byMake=new Map(),rows=[],seen=new Set();
 for(const [make,models] of entries){
  const m=clean(make),k=identity(m);if(!k||byMake.has(k)||!Array.isArray(models)||!models.length||models.length>512)throw Error('invalid-make');
  byMake.set(k,m);
  for(const value of models){
   const model=clean(value),id=identity(model),pair=k+'|'+id;
   if(!id||seen.has(pair)||rows.length>=MAX_ROWS)throw Error('invalid-model');
   seen.add(pair);rows.push(Object.freeze({make:m,model}));
  }
 }
 const aliases=new Map();
 for(const [alias,target] of Object.entries(data.aliases)){
  const a=identity(clean(alias,150)),t=identity(clean(target));
  if(!a||!t||!byMake.has(t))continue; // Unresolved source hints are not identities.
  if(byMake.has(a)&&a!==t)continue;
  if(!aliases.has(t))aliases.set(t,[]);
  aliases.get(t).push(fold(alias));
 }
 return Object.freeze({rows:Object.freeze(rows),searchKeys:Object.freeze(rows.map(r=>Object.freeze([fold(r.make),fold(r.model),...(aliases.get(identity(r.make))||[])])))});
}
function search(catalog,query='',page=0){
 if(typeof query!=='string'||query.length>100||!Number.isSafeInteger(page)||page<0)throw Error('invalid-search');
 const q=fold(query),words=q.split(' ').filter(Boolean);
 const matches=catalog.rows.flatMap((row,i)=>{
  const [make,model,...aliases]=catalog.searchKeys[i],labels=[make+' '+model,...aliases.map(a=>a+' '+model)];
  if(!words.length)return [{row,i,rank:0}];
  if(!labels.some(l=>words.every(w=>l.includes(w))))return [];
  const rank=labels.some(l=>l===q)?3:model===q?2:labels.some(l=>words.every(w=>l.split(' ').includes(w)))?1:0;
  return [{row,i,rank}];
 }).sort((a,b)=>b.rank-a.rank||a.i-b.i);
 const pages=Math.max(1,Math.ceil(matches.length/PAGE));page=Math.min(page,pages-1);
 return {total:matches.length,page,pages,rows:matches.slice(page*PAGE,(page+1)*PAGE).map(x=>x.row)};
}
function store(storage){
 return Object.freeze({
  read(){try{const raw=storage?.getItem(KEY);return raw?parse(raw):null}catch{return null}},
  save(raw){const data=parse(raw);if(!storage)throw Error('storage-unavailable');storage.setItem(KEY,raw);return data},
  remove(){if(!storage)throw Error('storage-unavailable');storage.removeItem(KEY)}
 });
}
function choose(form,row){
 const make=form.querySelector('[name="make"]'),model=form.querySelector('[name="model"]');
 if(!make||!model)throw Error('missing-fields');
 const m=clean(row.make),n=clean(row.model);
 make.value=m;make.dispatchEvent(new Event('input',{bubbles:true}));
 model.value=n;model.dispatchEvent(new Event('input',{bubbles:true}));
}
function bindForm(form,lang='ar'){
 if(!root.document||!form?.querySelector('[name="make"]')||!form.querySelector('[name="model"]')||form.querySelector('[data-local-catalog]'))return false;
 const d=root.document,tr=(ar,en)=>lang==='en'?en:ar,el=(tag,value)=>{const n=d.createElement(tag);if(value)n.textContent=value;return n};
 let storage;try{storage=root.localStorage}catch{}
 const db=store(storage);let catalog=db.read(),page=0,epoch=0;
 const box=el('details');box.dataset.localCatalog='true';box.className='egypt-bridge-status';
 const summary=el('summary',tr('استيراد كتالوج مركبات محلي','Import local vehicle catalog'));
 const note=el('p',tr('أسماء مرجعية فقط، لا تثبت نوع المركبة أو سنة الصنع أو توافق الصيانة وOBD. الاختيار يملأ الماركة والموديل فقط؛ راجع باقي الحقول قبل الحفظ.','Reference labels only; no vehicle type, year, service or OBD fitment is certified. Selection fills make and model only; check the other fields before saving.'));
 const credit=el('p',tr('احتفظ بملف نسب البيانات الأصلي. Vehicle data by VehiclesDB (vehiclesdb.com).','Keep the original attribution file. Vehicle data by VehiclesDB (vehiclesdb.com).'));
 const fileLabel=el('label',tr('اختر ملف كتالوج CarMate JSON','Select CarMate catalog JSON')),file=el('input');file.type='file';file.accept='.json,application/json';fileLabel.append(file);
 const searchLabel=el('label',tr('بحث بالماركة أو الموديل','Search make or model')),q=el('input');q.type='search';q.maxLength=100;q.autocomplete='off';searchLabel.append(q);
 const status=el('p');status.setAttribute('role','status');
 const list=el('div');list.className='car-catalog-results';
 const buttons=el('div');const button=(title,fn)=>{const b=el('button',title);b.type='button';b.onclick=fn;buttons.append(b);return b};
 const prev=button(tr('السابق','Previous'),()=>{page=Math.max(0,page-1);render()});
 const next=button(tr('التالي','Next'),()=>{page++;render()});
 const remove=button(tr('إزالة الكتالوج المحلي','Remove local catalog'),()=>{epoch++;try{db.remove();catalog=null;file.value='';q.value='';page=0;render()}catch{status.textContent=tr('تعذر إزالة الكتالوج.','Could not remove the catalog.')}});
 function render(){
  list.replaceChildren();q.disabled=!catalog;remove.disabled=!catalog;
  if(!catalog){prev.disabled=next.disabled=true;status.textContent=tr('لم يتم استيراد كتالوج.','No catalog imported.');return}
  const result=search(catalog,q.value,page);page=result.page;
  status.textContent=tr('النتائج: ','Matches: ')+result.total+' / '+catalog.rows.length+' · '+(page+1)+' / '+result.pages;
  prev.disabled=page===0;next.disabled=page+1>=result.pages;
  for(const row of result.rows){
   const b=el('button');b.type='button';b.className='car-catalog-result';b.append(el('bdi',row.make+' — '+row.model));b.onclick=()=>{try{choose(form,row);box.open=false;summary.focus()}catch{status.textContent=tr('تعذر الاختيار.','Could not select label.')}};list.append(b);
  }
 }
 file.onchange=async()=>{const ticket=++epoch,f=file.files?.[0];if(!f)return;
  try{if(f.size>MAX)throw Error('invalid-size');const raw=await f.text();if(ticket!==epoch||!form.isConnected)return;catalog=db.save(raw);q.value='';page=0;render()}
  catch{if(ticket!==epoch)return;file.value='';status.textContent=tr('الملف غير صالح أو التخزين غير متاح؛ الكتالوج السابق لم يتغير.','Invalid file or storage unavailable; previous catalog unchanged.')}
 };
 q.oninput=()=>{page=0;render()};
 box.append(summary,note,credit,fileLabel,searchLabel,status,list,buttons);
 const host=form.querySelector('[name="make"]').closest('label');if(host)host.before(box);else form.prepend(box);
 render();return true;
}
const api=Object.freeze({parse,search,store,choose,bindForm,KEY,MAX,PAGE});
root.TablohLocalVehicleCatalog=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
