export function decodeCatalog(fields,kind){
 if(!['content','database'].includes(kind))throw Error('Invalid kind');
 if(fields?.active?.booleanValue!==true)return null;
 const title=fields.title?.stringValue,body=fields.body?.stringValue,rawRevision=fields.revision?.integerValue;
 if(typeof rawRevision!=='string'||!(/^[1-9][0-9]*$/).test(rawRevision))throw Error('Invalid revision encoding');
 const revision=Number(rawRevision);
 if(typeof title!=='string'||!title.trim()||title.length>200||typeof body!=='string'||body.length>30000||!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid catalog');
 if(kind==='database'){const v=JSON.parse(body);if(!['vehicle','maintenance'].includes(v?.type)||typeof v.source!=='string'||!v.source.trim()||!['verified','estimated','unverified'].includes(v.verification))throw Error('Invalid record');}
 return {title,body,revision};
}
async function readScopedCatalog(collection,kind,id,{fetchImpl=globalThis.fetch}={}){
 if(!['content','database'].includes(kind)||!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id))throw Error('Invalid key');
 const c=new AbortController(),t=setTimeout(()=>c.abort(),5000);
 try{const r=await fetchImpl('https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents/'+collection+'/'+kind+'/items/'+id,{signal:c.signal,credentials:'omit',redirect:'error',cache:'no-store'});if(r.status===404)return null;if(!r.ok)throw Error('HTTP '+r.status);const raw=await r.text();if(raw.length>200000)throw Error('Oversized response');return decodeCatalog(JSON.parse(raw).fields,kind)}finally{clearTimeout(t)}
}
export function readCatalog(kind,id,options){return readScopedCatalog('publicCatalog',kind,id,options)}
export function readPilotCatalog(kind,id,options){return readScopedCatalog('pilotCatalog',kind,id,options)}
const keyPattern=/^[a-z0-9][a-z0-9_-]{0,79}$/;
export function decodeIndex(fields){
 const values=fields?.keys?.arrayValue?.values??[],revision=Number(fields?.revision?.integerValue);
 if(!fields?.keys?.arrayValue||!Array.isArray(values)||values.length>200||!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid index');
 const keys=values.map(v=>v?.stringValue);
 if(keys.some(k=>typeof k!=='string'||!keyPattern.test(k))||new Set(keys).size!==keys.length)throw Error('Invalid index keys');
 return {keys,revision};
}
export async function readIndex(scope,kind,{fetchImpl=globalThis.fetch}={}){
 if(!['pilot','production'].includes(scope)||!['content','database'].includes(kind))throw Error('Invalid index scope');
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),5000);
 try{
  const r=await fetchImpl('https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents/catalogIndexes/'+scope+'_'+kind,{signal:c.signal,credentials:'omit',redirect:'error',cache:'no-store'});
  if(r.status===404)return {keys:[],revision:0};
  if(!r.ok)throw Error('Index unavailable');
  const raw=await r.text();if(raw.length>50000)throw Error('Oversized index');
  return decodeIndex(JSON.parse(raw).fields);
 }finally{clearTimeout(timer)}
}
export async function readCatalogPage(scope,kind,index,offset=0,{fetchImpl=globalThis.fetch,pageSize=10}={}){
 if(!['pilot','production'].includes(scope)||!['content','database'].includes(kind)||!Array.isArray(index?.keys)||index.keys.length>200||index.keys.some(k=>typeof k!=='string'||!keyPattern.test(k))||!Number.isSafeInteger(offset)||offset<0||offset>index.keys.length||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>10)throw Error('Invalid page');
 const read=scope==='pilot'?readPilotCatalog:readCatalog,keys=index.keys.slice(offset,offset+pageSize);
 const rows=await Promise.allSettled(keys.map(async id=>({id,record:await read(kind,id,{fetchImpl})})));
 return {items:rows.filter(r=>r.status==='fulfilled'&&r.value.record!==null).map(r=>({id:r.value.id,...r.value.record})),failed:rows.filter(r=>r.status==='rejected').length,next:offset+keys.length<index.keys.length?offset+keys.length:null};
}
// Explicit paired-device read-only inspection; never merge remote records into local vehicle data.
export function mountInspector(parent,{ar=false,read=readPilotCatalog,doc=parent.ownerDocument}={}){
 const section=doc.createElement('section'),heading=doc.createElement('h3'),kind=doc.createElement('select'),key=doc.createElement('input'),button=doc.createElement('button'),out=doc.createElement('pre');
 heading.textContent=ar?'معاينة محتوى AppCore (اختبار)':'AppCore content preview (pilot)';
 for(const value of ['content','database']){const option=doc.createElement('option');option.value=value;option.textContent=value==='content'?(ar?'المحتوى':'Content'):(ar?'الكتالوج':'Catalog');kind.append(option)}
 kind.setAttribute('aria-label',ar?'نوع المحتوى':'Content type');
 key.type='text';key.maxLength=80;key.autocomplete='off';key.placeholder=ar?'معرف السجل المنشور':'Published record ID';key.setAttribute('aria-label',key.placeholder);
 button.type='button';button.textContent=ar?'قراءة ومعاينة فقط':'Read and preview only';out.setAttribute('role','status');out.style.whiteSpace='pre-wrap';out.style.overflowWrap='anywhere';
 button.onclick=async()=>{
  if(button.disabled)return;
  const id=key.value.trim(),selected=kind.value;
  out.textContent='';
  if(!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id)){out.textContent=ar?'معرف غير صالح':'Invalid record ID';return}
  button.disabled=kind.disabled=key.disabled=true;
  try{
   const record=await read(selected,id);
   if(!record){out.textContent=ar?'لا يوجد سجل منشور':'No active published record';return}
   out.textContent=record.title+' | r'+record.revision+'\n'+(selected==='database'?JSON.stringify(JSON.parse(record.body),null,2):record.body);
  }catch{out.textContent=ar?'تعذر قراءة السجل؛ البيانات المحلية لم تتغير':'Read failed; local data unchanged'}
  finally{button.disabled=kind.disabled=key.disabled=false}
 };
 section.append(heading,kind,key,button,out);parent.append(section);return section;
}
if(typeof document!=='undefined')globalThis.AppCoreCatalog=Object.freeze({read:readCatalog,readPilot:readPilotCatalog,mountInspector});
