import {readIndex,readCatalogPage} from '../assets/appcore-catalog.mjs';
import {controlScope} from '../assets/appcore-scope.mjs';
const $=id=>document.getElementById(id),section=$('appcore-catalog-feed');
function currentScope(){try{const p=window.parent;if(p.Capacitor?.isNativePlatform?.()===true)return controlScope({native:true,storage:p.localStorage})}catch{}return controlScope()}
function pilotAllowed(){return currentScope()==='pilot'}
function localLabel(ar,en){try{return localStorage.getItem('3at-lang')==='en'?en:ar}catch{return ar}}
if(section){
 const kind=$('appcore-feed-kind'),load=$('appcore-feed-load'),pilot=$('appcore-feed-pilot'),more=$('appcore-feed-more'),search=$('appcore-feed-search'),status=$('appcore-feed-status'),results=$('appcore-feed-results');
 let scope=currentScope(),selected='database',index=null,offset=null,records=[],failed=0,busy=false;
 pilot.hidden=!pilotAllowed();if(pilotAllowed())load.hidden=true;
 function draw(){
  const q=search.value.trim().toLocaleLowerCase();
  const filtered=records.filter(r=>(r.title+' '+r.body).toLocaleLowerCase().includes(q));
  results.replaceChildren();
  for(const r of filtered){
   const card=document.createElement('article'),title=document.createElement('h3'),detail=document.createElement('p'),body=document.createElement('pre');
   card.className='item';title.textContent=r.title;
   if(selected==='database'){
    const data=JSON.parse(r.body);
    detail.textContent=localLabel('المصدر: ','Source: ')+data.source+' | '+localLabel('التوثيق: ','Verification: ')+({verified:localLabel('موثق حسب الناشر','Publisher-verified'),estimated:localLabel('تقديري','Estimated'),unverified:localLabel('غير موثق','Unverified')}[data.verification]);
    body.textContent=JSON.stringify(data,null,2);
   }else{detail.textContent=localLabel('محتوى عام منشور','Published public content');body.textContent=r.body}
   body.className='appcore-feed-body';card.append(title,detail,body);results.append(card);
  }
  status.textContent=(scope==='pilot'?localLabel('اختبار فقط — ','Pilot only — '):'')+localLabel('المحمّل: ','Loaded: ')+records.length+' / '+(index?.keys.length??0)+ (failed?localLabel('؛ تعذر قراءة ','; failed to read ')+failed:'');
  if(!filtered.length)results.append(Object.assign(document.createElement('p'),{textContent:localLabel('لا توجد نتائج محملة مطابقة','No matching loaded records')}));
  more.hidden=offset===null;
 }
 function controls(disabled){busy=disabled;kind.disabled=load.disabled=pilot.disabled=more.disabled=disabled}
 async function nextPage(){
  if(!index||offset===null||scope!==currentScope())return;
  const page=await readCatalogPage(scope,selected,index,offset);
  if(scope!==currentScope())throw Error('Scope changed');records.push(...page.items);failed+=page.failed;offset=page.next;draw();
 }
 async function start(target){
  if(busy||target!==currentScope())return;
  controls(true);scope=target;selected=kind.value;index=null;offset=null;records=[];failed=0;results.replaceChildren();more.hidden=true;
  status.textContent=localLabel('جارٍ التحميل…','Loading…');
  try{index=await readIndex(scope,selected);offset=index.keys.length?0:null;if(offset===null)draw();else await nextPage()}
  catch{status.textContent=localLabel('تعذر تحميل الإضافات؛ الدليل المحلي لم يتغير','Additions unavailable; local directory unchanged')}
  finally{controls(false)}
 }
 load.onclick=()=>start(currentScope());pilot.onclick=()=>start('pilot');
 more.onclick=async()=>{if(busy||scope!==currentScope())return;controls(true);try{await nextPage()}catch{status.textContent=localLabel('تعذر التحميل؛ أعد المحاولة','Load failed; retry')}finally{controls(false)}};
 search.addEventListener('input',()=>{if(index&&scope===currentScope())draw()});
 kind.addEventListener('change',()=>{index=null;offset=null;records=[];results.replaceChildren();more.hidden=true;status.textContent=''});
}
