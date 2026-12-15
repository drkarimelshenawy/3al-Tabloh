(function(){'use strict';
 const core=window.TablohTripsCore,store=window.TablohTripStore;
 const $=id=>document.getElementById(id),el=(name,cls,text)=>{const x=document.createElement(name);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x};
 const lang=()=>localStorage.getItem('3at-lang')==='en'?'en':'ar',ar=()=>lang()==='ar';
 const t=(arabic,english)=>ar()?arabic:english;
 const fmt=n=>Number(n).toLocaleString(ar()?'ar-EG':'en-US',{maximumFractionDigits:2});
 const state={db:null,vehicleId:null,revision:0,rows:[],editingId:null,locked:false,switching:false};
 const nowLocal=()=>{const d=new Date(),offset=d.getTimezoneOffset()*60000;return new Date(d-offset).toISOString().slice(0,10)};
 function message(value,form=false){$(form?'formStatus':'notice').textContent=value||''}
 function switchLanguage(){const en=lang()==='en';document.documentElement.lang=en?'en':'ar';document.documentElement.dir=en?'ltr':'rtl';document.querySelectorAll('[data-ar][data-en]').forEach(node=>{node.textContent=node.getAttribute(en?'data-en':'data-ar')});document.querySelectorAll('[data-placeholder-ar][data-placeholder-en]').forEach(node=>{node.placeholder=node.getAttribute(en?'data-placeholder-en':'data-placeholder-ar')});$('language').textContent=en?'AR':'EN'}
 const escapeText=v=>String(v??'');
 const purpose=x=>x==='work'?t('عمل','Work'):x==='personal'?t('شخصية','Personal'):t('أخرى','Other');
 function renderStats(){const x=core.summary(state.rows),data=[
  [fmt(x.count),t('عدد الرحلات','Trips')],[fmt(x.confirmedKm)+' '+t('كم','km'),t('المسافة من العداد','Odometer distance')],
  [fmt(x.estimatedKm)+' '+t('كم','km'),t('المسافة التقديرية','Estimated distance')],
  [fmt(x.unknownCount),t('رحلات بلا مسافة','Trips without distance')],
  [fmt(x.parkingCost),t('مواقف وجراج','Parking costs')],[fmt(x.tollCost),t('رسوم الطرق','Tolls')]];
  const target=$('metrics');target.replaceChildren(...data.map(([value,title])=>{const box=el('article','metric'),num=el('strong','',value),caption=el('span','',title);box.append(num,caption);return box}));}
 function renderRows(){const filtered=state.rows.filter(r=>$('filter').value==='all'||r.purpose===$('filter').value).slice().sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt));
  const target=$('entries');target.replaceChildren();if(!filtered.length){target.append(el('p','empty',t('لا توجد رحلات مطابقة بعد.','No matching trips yet.')));return}
  for(const row of filtered){const card=el('article','entry'),head=el('div','entry-head'),route=el('strong','',ar()?`${row.from} ← ${row.to}`:`${row.from} → ${row.to}`),tag=el('span','tag',purpose(row.purpose)),distance=core.distance(row);
   head.append(route,tag);const sub=el('p','',`${row.date} · ${distance.km===null?t('المسافة غير مسجلة','Distance unknown'):fmt(distance.km)+' '+t('كم','km')+(distance.quality==='estimated'?t(' (تقديري)',' (estimated)'):'')}`);
   const fees=el('p','',`${t('مواقف','Parking')}: ${fmt(row.parkingCost)} · ${t('طرق','Tolls')}: ${fmt(row.tollCost)}`);
   const acts=el('div','entry-actions');const edit=el('button','',t('تعديل','Edit')),del=el('button','danger',t('حذف','Delete'));edit.type='button';del.type='button';
   edit.addEventListener('click',()=>beginEdit(row));del.addEventListener('click',()=>removeRow(row));acts.append(edit,del);
   card.append(head,sub,fees);if(row.notes)card.append(el('p','',row.notes));card.append(acts);target.append(card);
  }
 }
 function render(){renderStats();renderRows();$('csv').disabled=!state.rows.length}
 function distanceMode(){const mode=document.querySelector('[name="distanceMode"]:checked')?.value||'odo';$('odometerFields').hidden=mode!=='odo';$('estimateFields').hidden=mode!=='estimate';$('form').elements.startOdo.disabled=mode!=='odo';$('form').elements.endOdo.disabled=mode!=='odo';$('form').elements.manualDistanceKm.disabled=mode!=='estimate'}
 function resetForm(){state.editingId=null;$('form').reset();$('form').elements.date.value=nowLocal();$('form').elements.date.max=nowLocal();document.querySelector('[name="distanceMode"][value="odo"]').checked=true;distanceMode();$('submit').textContent=t('حفظ الرحلة','Save trip');$('cancel').hidden=true;message('',true)}
 function beginEdit(row){state.editingId=row.id;const f=$('form').elements;
  for(const key of ['date','purpose','from','to','notes','startOdo','endOdo','manualDistanceKm','tollCost','parkingCost'])f[key].value=row[key]??'';
  const mode=row.startOdo!==null?'odo':row.manualDistanceKm!==null?'estimate':'unknown';document.querySelector(`[name="distanceMode"][value="${mode}"]`).checked=true;distanceMode();
  $('submit').textContent=t('حفظ التعديل','Save changes');$('cancel').hidden=false;message('',true);$('form').scrollIntoView({behavior:'smooth',block:'start'});f.from.focus()}
 function gather(){const f=$('form').elements,mode=document.querySelector('[name="distanceMode"]:checked').value,old=state.rows.find(x=>x.id===state.editingId);
  if(mode==='estimate'&&!f.manualDistanceKm.value.trim())throw Error('invalid-distance');
  if(mode==='odo'&&(!f.startOdo.value.trim()||!f.endOdo.value.trim()))throw Error('partial-odometer');
  return core.validate({id:old?.id||crypto.randomUUID(),vehicleId:state.vehicleId,date:f.date.value,purpose:f.purpose.value,
    from:f.from.value,to:f.to.value,notes:f.notes.value,startOdo:mode==='odo'?f.startOdo.value:null,endOdo:mode==='odo'?f.endOdo.value:null,
    manualDistanceKm:mode==='estimate'?f.manualDistanceKm.value:null,tollCost:f.tollCost.value,parkingCost:f.parkingCost.value,
    createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()})}
 function describe(error){const key=error?.message;const values={
  'partial-odometer':t('أدخل قراءتي العداد معًا، أو اختار مسافة تقديرية.','Enter both odometer readings, or use estimated distance.'),
  'invalid-odometer':t('قراءة النهاية لازم تكون أكبر من البداية، وأرقام صحيحة.','End odometer must be greater than start; use whole numbers.'),
  'invalid-distance':t('المسافة التقديرية لازم تكون رقمًا موجبًا.','Estimated distance must be positive.'),
  'invalid-cost':t('راجع قيمة الرسوم والمواقف.','Check the entered costs.'),
  'invalid-date':t('راجع تاريخ الرحلة.','Check the date.'),
  'invalid-place':t('اكتب مكان البداية والنهاية (100 حرف لكل مكان).','Enter from and to (max 100 characters each).'),
  'edit-conflict':t('تم تعديل الرحلات من نافذة أخرى. تم تحديث القائمة، راجع التعديلات قبل الحفظ.','Trips changed in another tab. Review the refreshed list before saving.'),
  'journal-corrupt':t('بعض الرحلات المستعادة تالفة. تم إيقاف الكتابة لحماية النسخة القديمة. صدّر نسخة احتياطية قبل إصلاح البيانات.','Some restored trips are corrupt. Saving is blocked to protect original data; export a backup before repair.'),
  'trip-limit':t('وصلت للحد الآمن 1000 رحلة لهذه السيارة. صدّر نسخة CSV قبل تحرير السجل.','This car reached the 1000-trip safety limit. Export a CSV before editing.'),
  'active-trip-vehicle-locked':t('أنهِ الرحلة النشطة أولًا قبل تبديل المركبة.','Finish the active trip before changing vehicle.'),
  'active-obd-vehicle-locked':t('افصل محول OBD قبل تبديل المركبة.','Disconnect the OBD adapter before changing vehicle.'),
  'vehicle-missing':t('السيارة لم تعد موجودة. افتح التطبيق الأساسي.','Car no longer exists. Return to the main app.'),
  'initialize-main-app':t('ابدأ بإضافة سيارة من التطبيق الأساسي أولًا.','Add a car in the main app first.')};
  return values[key]||t('تعذر إتمام العملية. بياناتك القديمة محفوظة.','Could not complete the operation. Existing data was not changed.')}
 async function refresh(){const j=await store.readJournal(state.db,state.vehicleId);state.rows=j.entries;state.revision=j.revision;render();if(j.invalidCount>0)message(describe(Error('journal-corrupt')))}
 async function save(event){event.preventDefault();if(state.locked||state.switching)return;
  let row;try{row=gather()}catch(error){message(describe(error),true);return}
  state.locked=true;$('submit').disabled=true;
  try{await store.change(state.db,state.vehicleId,state.revision,{type:'upsert',row});await refresh();resetForm();message(t('اتحفظت الرحلة بنجاح.','Trip saved successfully.'),true)}
  catch(error){if(error.message==='edit-conflict'){await refresh();resetForm()}message(describe(error),true)}
  finally{state.locked=false;$('submit').disabled=false}}
 async function removeRow(row){if(state.locked||state.switching)return;if(!confirm(t(`حذف رحلة ${row.from} ← ${row.to}؟ لا يمكن التراجع.`,`Delete ${row.from} to ${row.to}? This cannot be undone.`)))return;
  state.locked=true;try{await store.change(state.db,state.vehicleId,state.revision,{type:'delete',id:row.id});await refresh();if(state.editingId===row.id)resetForm();message(t('تم حذف الرحلة.','Trip deleted.'))}catch(error){if(error.message==='edit-conflict')await refresh();message(describe(error))}finally{state.locked=false}}
 function download(){const rows=state.rows.filter(r=>$('filter').value==='all'||r.purpose===$('filter').value);
  const csv='\ufeff'+core.toCSV(rows),blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`3al-tabloh-trips-${state.vehicleId.slice(0,16)}-${nowLocal()}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 async function selectCar(){
  const requested=$('car').value,previous=state.vehicleId;
  if(state.locked||state.switching||!requested||requested===previous){$('car').value=previous;return}
  state.switching=true;$('car').disabled=true;
  let selected=false;
  try{
   await window.TablohActiveVehicle.select(state.db,requested);
   selected=true;
   state.vehicleId=requested;state.editingId=null;resetForm();message('');await refresh();
  }catch(error){if(!selected)$('car').value=previous;message(describe(error))}
  finally{state.switching=false;$('car').disabled=false}
 }
 window.addEventListener('tabloh-active-vehicle',async()=>{
  if(!state.db||state.locked||state.switching)return;state.switching=true;
  try{const {vehicles,active}=await store.readVehicles(state.db);if(active&&active!==state.vehicleId&&vehicles.some(x=>x.id===active)){state.vehicleId=active;$('car').value=active;resetForm();await refresh()}}
  catch(error){message(describe(error))}finally{state.switching=false}
 });
 async function start(){switchLanguage();$('language').addEventListener('click',()=>{const next=ar()?'en':'ar';localStorage.setItem('3at-lang',next);switchLanguage();resetForm();render()});
  document.querySelectorAll('[name="distanceMode"]').forEach(x=>x.addEventListener('change',distanceMode));$('form').addEventListener('submit',save);
  $('cancel').addEventListener('click',resetForm);$('csv').addEventListener('click',download);$('filter').addEventListener('change',renderRows);$('car').addEventListener('change',selectCar);
  try{state.db=await store.open();const {vehicles,active}=await store.readVehicles(state.db),picker=$('car');picker.replaceChildren();
   for(const car of vehicles){const opt=el('option','',`${car.make||''} ${car.model||''} · ${car.year||''}`);opt.value=car.id;picker.append(opt)}
   if(!vehicles.length){message(t('مفيش عربيات مسجلة؛ ارجع للتطبيق واضف أول عربية.','No cars yet. Add your first car in the main app.'));return}
   picker.disabled=false;state.vehicleId=vehicles.find(x=>x.id===active)?.id||vehicles.find(x=>x.status==='active')?.id||vehicles[0].id;
   picker.value=state.vehicleId;$('content').hidden=false;resetForm();message('');await refresh();
  }catch(error){message(describe(error))}
 }
 start();
})();
