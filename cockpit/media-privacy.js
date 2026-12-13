/* Media privacy and data (spec 46, 48). Says what media data is kept, lets it be
   exported and deleted, and states plainly that nothing is uploaded and that
   another app's session is only read. */
(function(root){'use strict';
 const KEYS=['3al-tabloh:smart-media:v1','3al-tabloh:media-library:v1','3al-tabloh:media-levels:v1','3al-tabloh:media-session:v1','3al-tabloh:radio:v1'];
 const L=(value,en)=>value[en?'en':'ar'];
 function inventory(store){
  const entries=[];
  for(const key of KEYS){
   let raw=null;try{raw=store?.getItem(key)??null}catch{}
   entries.push({key,stored:raw!==null,bytes:raw?raw.length:0});
  }
  return entries;
 }
 function statements(lang='ar'){
  const en=lang==='en';
  return [
   L({ar:'بيانات الميديا بتاعتك محفوظة على الجهاز بس: المكتبة والمستويات وآخر جلسة.',en:'Your media data stays on the device: the library, the levels and the last session.'},en),
   L({ar:'الراديو بيتصل بمزوّد البث عند التشغيل؛ المفضلة وآخر رابط محفوظين على الجهاز.',en:'Radio playback connects to the station provider; favourites and the last link are kept on the device.'},en),
   L({ar:'مفيش أي حاجة من الميديا بتترفع لأي سيرفر.',en:'Nothing from your media is uploaded to any server.'},en),
   L({ar:'بيانات جلسة تطبيق تاني بتتقرأ للعرض والتحكم في الأوامر المدعومة بناءً على اختيارك، وقد يتحفظ ملخص آخر جلسة محليًا.',en:'Other app sessions are read for display and supported controls you request. The last session summary may be saved locally.'},en),
   L({ar:'حفظ صلاحيات الملفات اختياري وداخل أندرويد فقط. مسح قائمة الملفات المحفوظة يلغي الصلاحيات التي حفظها المشغّل؛ لا تُصدَّر الصلاحيات أو مسارات الملفات.',en:'Remembered file access is optional and private to Android. Forget the saved queue to revoke player-owned grants; permissions and document URIs are not exported.'},en)];
 }
 function exportFile(store,now){
  const stamp=new Date(Number.isFinite(now)?now:Date.now()).toISOString().slice(0,19).replace(/[:T]/g,'-');
  return {filename:'tabloh-media-'+stamp+'.json',json:exportData(store)};
 }
 function download(store,doc=root.document,now){
  const file=exportFile(store,now);
  if(typeof root.Blob!=='function'||!root.URL?.createObjectURL)return {...file,downloaded:false};
  const blob=new root.Blob([file.json],{type:'application/json'}),url=root.URL.createObjectURL(blob);
  const link=doc.createElement('a');link.href=url;link.download=file.filename;link.rel='noopener';
  doc.body.append(link);link.click();link.remove();
  root.setTimeout(()=>{try{root.URL.revokeObjectURL(url)}catch{}},1000);
  return {...file,downloaded:true};
 }
 function exportData(store){
  const data={exportedAt:new Date().toISOString(),keys:{}};
  for(const key of KEYS){let raw=null;try{raw=store?.getItem(key)??null}catch{};if(raw!==null)data.keys[key]=raw}
  return JSON.stringify(data,null,2);
 }
 function removeAll(store){
  const removed=[];
  for(const key of KEYS){let had=false;try{had=store?.getItem(key)!==null;store?.removeItem(key)}catch{};if(had)removed.push(key)}
  return {removed};
 }
 const api={KEYS,inventory,statements,exportData,exportFile,download,removeAll};
 root.TablohMediaPrivacy=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function render(){
  const host=doc.getElementById('media-privacy');
  if(!host)return;
  const lang=doc.documentElement.lang==='en'?'en':'ar';
  host.replaceChildren();
  for(const text of statements(lang))host.append(node('p','obd-settings-note',text));
  for(const entry of inventory(root.localStorage)){
   host.append(node('p','obd-settings-note',entry.key+' · '+(entry.stored?entry.bytes+' bytes':L({ar:'فاضي',en:'empty'},lang==='en'))));
  }
  const row=node('div','obd-row');
  const copy=node('button','obd-button obd-quiet',L({ar:'صدّر البيانات',en:'Export the data'},lang==='en'));
  copy.type='button';copy.id='media-privacy-export';
  copy.addEventListener('click',()=>{
   const result=download(root.localStorage,doc);
   copy.textContent=result.downloaded?L({ar:'اتنزّلت',en:'Downloaded'},lang==='en'):L({ar:'التنزيل مش مدعوم هنا',en:'Download is not supported here'},lang==='en');
   root.dispatchEvent(new CustomEvent('tabloh-media-export',{detail:{filename:result.filename,bytes:result.json.length,downloaded:result.downloaded}}));
  });
  const wipe=node('button','obd-button obd-quiet',L({ar:'امسح بيانات الميديا',en:'Delete the media data'},lang==='en'));
  wipe.type='button';wipe.id='media-privacy-delete';
  wipe.addEventListener('click',()=>{const result=removeAll(root.localStorage);root.dispatchEvent(new CustomEvent('tabloh-media-deleted',{detail:result}));render()});
  row.append(copy,wipe);host.append(row);
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
})(typeof globalThis!=='undefined'?globalThis:this);
