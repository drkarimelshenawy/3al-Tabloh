/* UI only. No ECU access, tracking, local storage, remote calls or generated repair advice. */
(function(){'use strict';
const input=document.getElementById('q'),clear=document.getElementById('clear'),list=document.getElementById('results-list'),count=document.getElementById('count'),status=document.getElementById('copy-status');
const filters=[...document.querySelectorAll('[data-system]')];
let entries=null,selected='all',delay=null;
const node=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;};
function render(){
 if(!entries)return;const q=input.value;
 const {total,items,needsQuery}=TablohDiagnostics.search(entries,q,selected);
 const frag=document.createDocumentFragment();
 if(needsQuery){count.textContent='جاهز للبحث';frag.append(node('p','empty','اكتب حرفين على الأقل، أو اختر أحد الأكواد للتجربة.'))}
 else if(!total){count.textContent='لا توجد نتائج';frag.append(node('p','empty','لم نجد وصفًا مطابقًا في هذا المرجع. عدم وجود الكود لا ينفي وجود عطل؛ افحص دليل السيارة.'))}
 else{
   count.textContent=`${total.toLocaleString('en-US')} نتيجة${total>items.length?' · يعرض أول '+items.length:''}`;
   for(const entry of items){
     const card=node('article','result');
     const head=node('div','result-head'),code=node('code','',entry.code),name=node('span','system-label',TablohDiagnostics.SYSTEMS[entry.system].ar);
     head.append(code,name);
     const description=node('p','description',entry.description);description.dir='ltr';description.lang='en';
     const footer=node('div','result-actions');
     const note=node('small','caveat','وصف مرجعي · قد يختلف حسب الشركة والموديل · ليس تشخيصًا');
     const copy=node('button','copy-code','نسخ الكود');copy.type='button';copy.setAttribute('aria-label',`نسخ الكود ${entry.code}`);
     copy.addEventListener('click',async()=>{
       try{if(!navigator.clipboard?.writeText)throw Error('not-supported');await navigator.clipboard.writeText(entry.code);status.textContent=`تم نسخ ${entry.code}`}
       catch{status.textContent=`تعذر النسخ. الكود هو ${entry.code}`;}
     });
     footer.append(note,copy);card.append(head,description,footer);frag.append(card);
   }
 }
 list.replaceChildren(frag);
}
function setFilter(value){
 selected=['all','P','B','C','U'].includes(value)?value:'all';
 for(const b of filters){const on=b.dataset.system===selected;b.setAttribute('aria-pressed',on?'true':'false');b.classList.toggle('active',on)}
 render();
}
for(const b of filters)b.addEventListener('click',()=>setFilter(b.dataset.system));
input.addEventListener('input',()=>{clearTimeout(delay);delay=setTimeout(render,75)});
clear.addEventListener('click',()=>{input.value='';setFilter('all');input.focus()});
for(const b of document.querySelectorAll('[data-example]'))b.addEventListener('click',()=>{input.value=b.dataset.example;setFilter('all');input.focus()});
try{const query=new URLSearchParams(location.search).get('code');if(query&&TablohDiagnostics.CODE.test(query.toUpperCase()))input.value=query.toUpperCase()}catch{}
fetch('codes.json?v=0.9.9.7',{cache:'default'}).then(r=>{if(!r.ok)throw Error('load-failed');return r.json()}).then(data=>{
 entries=TablohDiagnostics.prepare(TablohDiagnostics.validate(data));
 document.getElementById('source-status').textContent=`${entries.length.toLocaleString('en-US')} وصف مرجعي محلي · لم تُراجع جميعها فنيًا`;
 render();
}).catch(()=>{count.textContent='خطأ في التحميل';list.replaceChildren(node('p','empty','تعذر تحميل أو التحقق من فهرس الأكواد. شغّل الموقع عبر HTTP Server، أو أعد تنزيل الحزمة السليمة.'))});
})();