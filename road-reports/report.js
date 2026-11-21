/* Local-only manual road-condition journal; no geolocation, sensor or network calls. */
(function(){
 'use strict';
 const core=window.TablohRoadCore,store=window.TablohRoadStore;
 const $=id=>document.getElementById(id),element=(tag,className,value)=>{
  const n=document.createElement(tag);if(className)n.className=className;if(value!==undefined)n.textContent=value;return n;
 };
 const state={db:null,vehicleId:null,rows:[],revision:0,editing:null,busy:false};
 const ar=()=>localStorage.getItem('3at-lang')!=='en', t=(a,b)=>ar()?a:b;
 const day=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
 const typeNames={pothole:['حفرة','Pothole'],speedBump:['مطب','Speed bump'],uneven:['طريق غير مستوٍ','Uneven road'],flooded:['تجمع مياه','Standing water'],other:['أخرى','Other']};
 const severityNames={low:['خفيفة','Low'],medium:['متوسطة','Medium'],high:['شديدة','High']};
 const label=(names,value)=>names[value]?.[ar()?0:1]||value;
 const status=(value,inside=false)=>{(inside?$('formStatus'):$('status')).textContent=value||''};
 const describe=e=>({'storage-unavailable':t('التخزين المحلي غير متاح.','Local storage unavailable.'),
  'initialize-main-app':t('افتح التطبيق الأساسي وأضف سيارة قبل تسجيل ملاحظة.','Open the main app and add a vehicle first.'),
  'vehicle-missing':t('السيارة غير موجودة؛ ارجع للتطبيق الأساسي.','Vehicle no longer exists.'),
  'journal-corrupt':t('بيانات مستعادة غير سليمة؛ تم إيقاف الكتابة لحمايتها. اعمل نسخة احتياطية أولاً.','Restored data is invalid. Writes stopped to preserve it. Back up first.'),
  'edit-conflict':t('اتغيرت البيانات في نافذة تانية. راجع القائمة المحدثة.','Data changed in another tab. Review the refreshed list.'),
  'report-limit':t('وصلت للحد الأقصى 500 ملاحظة للسيارة. صدّر الملف.','Reached 500 reports per vehicle. Export the CSV.'),
  'invalid-area':t('اكتب وصفًا عامًا للمنطقة من 3 إلى 120 حرفًا.','Enter a general location description, 3–120 characters.'),
  'invalid-date':t('راجع تاريخ الملاحظة.','Check the date.'),
  'invalid-category':t('اختار نوعًا وحدّة صحيحة.','Choose a valid type and severity.')})[e?.message]||t('تعذر الحفظ، ولم يتم تغيير السجل.','Could not save; previous data was not modified.');
 function language(){const en=!ar();document.documentElement.lang=en?'en':'ar';document.documentElement.dir=en?'ltr':'rtl';
  document.querySelectorAll('[data-ar][data-en]').forEach(x=>{x.textContent=x.getAttribute(en?'data-en':'data-ar')});
  document.querySelectorAll('[data-placeholder-ar][data-placeholder-en]').forEach(x=>{x.placeholder=x.getAttribute(en?'data-placeholder-en':'data-placeholder-ar')});
  $('lang').textContent=en?'AR':'EN';}
 function metrics(){const s=core.summary(state.rows);const data=[[s.count,t('إجمالي الملاحظات','Observations')],[s.potholes,t('ملاحظات الحفر','Pothole notes')],[s.high,t('شديدة حسب تقديرك','Rated high by you')]];
  $('metrics').replaceChildren(...data.map(([count,title])=>{const card=element('article','metric'),num=element('strong','',String(count)),name=element('span','',title);card.append(num,name);return card}));}
 function items(){const rows=state.rows.filter(x=>$('filter').value==='all'||x.kind===$('filter').value).slice().sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt));
  const target=$('items');target.replaceChildren();if(!rows.length){target.append(element('p','',t('لا توجد ملاحظات مطابقة بعد.','No matching observations yet.')));return}
  for(const row of rows){const card=element('article','item'),head=element('div','item-head'),title=element('strong','',row.area),pill=element('span','pill '+row.severity,label(severityNames,row.severity));
   head.append(title,pill);card.append(head,element('p','',`${row.date} • ${label(typeNames,row.kind)}`));
   if(row.note)card.append(element('p','',row.note));card.append(element('p','muted',t('ملاحظة شخصية غير موثقة','Unverified personal note')));
   const actions=element('div','item-actions'),edit=element('button','',t('تعديل','Edit')),remove=element('button','danger',t('حذف','Delete'));
   edit.type=remove.type='button';edit.addEventListener('click',()=>beginEdit(row));remove.addEventListener('click',()=>deleteReport(row));actions.append(edit,remove);card.append(actions);target.append(card);
  }
 }
 function render(){metrics();items();$('export').disabled=!state.rows.length}
 function reset(){state.editing=null;$('form').reset();$('form').elements.date.value=day();$('form').elements.date.max=day();$('save').textContent=t('حفظ الملاحظة','Save observation');$('cancel').hidden=true;status('',true)}
 function beginEdit(row){state.editing=row.id;const f=$('form').elements;for(const key of ['date','area','kind','severity','note'])f[key].value=row[key];
  $('save').textContent=t('حفظ التعديل','Save changes');$('cancel').hidden=false;status('',true);$('form').scrollIntoView({behavior:'smooth',block:'start'});f.area.focus()}
 function rowFromForm(){const f=$('form').elements,existing=state.rows.find(x=>x.id===state.editing);
  return core.validate({id:existing?.id||crypto.randomUUID(),vehicleId:state.vehicleId,date:f.date.value,area:f.area.value,kind:f.kind.value,severity:f.severity.value,note:f.note.value,createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()})}
 async function refresh(){const result=await store.read(state.db,state.vehicleId);state.rows=result.entries;state.revision=result.revision;render();if(result.invalidCount)status(describe(Error('journal-corrupt')))}
 async function save(event){event.preventDefault();if(state.busy)return;let row;try{row=rowFromForm()}catch(error){status(describe(error),true);return}
  state.busy=true;$('save').disabled=true;
  try{await store.mutate(state.db,state.vehicleId,state.revision,{type:'upsert',row});await refresh();reset();status(t('تم حفظ الملاحظة الخاصة بك.','Private observation saved.'),true)}
  catch(error){if(error.message==='edit-conflict'){await refresh();reset()}status(describe(error),true)}
  finally{state.busy=false;$('save').disabled=false}}
 async function deleteReport(row){if(state.busy)return;if(!confirm(t('حذف هذه الملاحظة الشخصية؟','Delete this private observation?')))return;
  state.busy=true;try{await store.mutate(state.db,state.vehicleId,state.revision,{type:'delete',id:row.id});await refresh();if(state.editing===row.id)reset();status(t('تم الحذف.','Deleted.'))}
  catch(error){if(error.message==='edit-conflict')await refresh();status(describe(error))}finally{state.busy=false}}
 function download(){const rows=state.rows.filter(x=>$('filter').value==='all'||x.kind===$('filter').value);
  const content='\ufeff'+core.toCSV(rows),url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`3al-tabloh-private-road-notes-${day()}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 async function selectCar(){state.vehicleId=$('car').value;reset();await refresh();status('')}
 async function boot(){language();$('lang').addEventListener('click',()=>{localStorage.setItem('3at-lang',ar()?'en':'ar');language();reset();render()});
  $('form').addEventListener('submit',save);$('cancel').addEventListener('click',reset);$('filter').addEventListener('change',items);$('export').addEventListener('click',download);$('car').addEventListener('change',selectCar);
  try{state.db=await store.open();const {cars,active}=await store.vehicles(state.db),picker=$('car');picker.replaceChildren();
   for(const car of cars){const option=element('option','',`${car.make||''} ${car.model||''} · ${car.year||''}`);option.value=car.id;picker.append(option)}
   if(!cars.length){status(t('أضف سيارة في التطبيق الرئيسي الأول.','Add a car in the main app first.'));return}
   picker.disabled=false;state.vehicleId=cars.find(c=>c.id===active)?.id||cars.find(c=>c.status==='active')?.id||cars[0].id;picker.value=state.vehicleId;
   $('content').hidden=false;reset();await refresh();status('')
  }catch(error){status(describe(error))}
 }
 boot();
})();