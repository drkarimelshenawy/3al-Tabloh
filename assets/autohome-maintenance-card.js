/* AutoHome maintenance: read-only view of the active Garage car's existing plans. */
(function(root){'use strict';
 const DAY=86400000;
 function dayValue(value){
  const v=typeof value==='string'?value.slice(0,10):'';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;
  const parsed=Date.parse(v+'T00:00:00Z');
  return Number.isFinite(parsed)&&new Date(parsed).toISOString().slice(0,10)===v? parsed:null;
 }
 function distanceValue(value,allowZero=false){
  if(typeof value!=='number'&&!(typeof value==='string'&&/^\d+$/.test(value)))return null;
  const n=Number(value);return Number.isSafeInteger(n)&&n>=(allowZero?0:1)&&n<=9999999?n:null;
 }
 function localDate(now=new Date()){
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 }
 function findNext(vehicle,records,smart=[],today=localDate()){
  if(!vehicle||!vehicle.id)return null;
  const todayValue=dayValue(today);
  if(todayValue===null)return null;
  const current=distanceValue(vehicle.currentOdometer);
  const explicit=records.filter(x=>x?.vehicleId===vehicle.id&&(x.status==='planned'||x.status==='completed'));
  const options=[...explicit,...smart.filter(x=>x?.vehicleId===vehicle.id&&x.status==='smart'&&!x.needsCalibration)];
  return options.flatMap(row=>{
   const date=dayValue(row.nextDueDate),odometer=distanceValue(row.nextDueOdometer);
   if(date===null&&odometer===null)return [];
   const days=date===null?null:(date-todayValue)/DAY;
   const km=odometer===null||current===null?null:odometer-current;
   // Compare only relative urgency in existing dashboard alert bands, not an invented driving rate.
   const rank=Math.min(days===null?Infinity:days/30,km===null?Infinity:km/1000);
   return [{row,date,odometer,days,km,rank,overdue:(days!==null&&days<0)||(km!==null&&km<0)}];
  }).sort((a,b)=>(a.rank-b.rank)||Number(!!a.row.estimated)-Number(!!b.row.estimated)||String(a.row.id).localeCompare(String(b.row.id)))[0]||null;
 }
 function readRows(db,id){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(['maintenanceEntries','settings'],'readonly');
   const store=tx.objectStore('maintenanceEntries'),hasIndex=store.indexNames.contains('vehicleId');
   const rows=hasIndex?store.index('vehicleId').getAll(id):store.getAll();
   const config=tx.objectStore('settings').get('smartMaintenance:'+id);
   tx.oncomplete=()=>resolve({rows:(rows.result||[]).filter(row=>row.vehicleId===id),config:config.result?.value});
   tx.onabort=()=>reject(tx.error||Error('maintenance-lookup-aborted'));
   tx.onerror=()=>reject(tx.error||Error('maintenance-lookup-failed'));
  });
 }
 if(typeof module==='object'&&module.exports){module.exports={dayValue,distanceValue,localDate,findNext};return}
 if(!root.document)return;
 // One read-only query shared by both visual surfaces. No new plans, writes or polling.
 async function readCurrent(){
  let db,vehicle=null,item=null,failed=false;
  try{
   const garage=root.TablohActiveVehicle;if(!garage)throw Error('garage-unavailable');
   db=await garage.open();({active:vehicle}=await garage.list(db));
   if(vehicle){const {rows,config}=await readRows(db,vehicle.id);const smart=root.TablohSmart?.buildPlans(vehicle,config,rows,localDate())||[];item=findNext(vehicle,rows,smart);}
  }catch{failed=true}finally{db?.close()}
  return {vehicle,item,failed};
 }
 root.TablohNativeMaintenance=Object.freeze({async read(){
  const {vehicle,item,failed}=await readCurrent();
  if(failed)return null;
  const name=[vehicle?.make,vehicle?.model].filter(Boolean).join(' ')||vehicle?.name||'';
  if(!item)return {vehicle:name,scheduled:false};
  const rule=item.row.smartKey&&root.TablohSmart?.ruleFor(item.row.smartKey);
  return {vehicle:name,scheduled:true,ar:rule?.ar||item.row.type||'',en:rule?.en||item.row.type||'',
   days:item.days,km:item.km,estimated:item.row.estimated===true,overdue:item.overdue===true};
 }});
 (root.TablohAutoHomeCards ||= {}).maintenance=(card)=>{
  const document=card.ownerDocument,ar=document.documentElement.lang!=='en',t=(a,b)=>ar?a:b;
  const locale=ar?'ar-EG':'en-GB',num=new Intl.NumberFormat(locale),fmt=new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',timeZone:'UTC'});
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
  const label=t('الصيانة القادمة','Upcoming maintenance');
  const title=el('span',label,'autohome-maint-label'),task=el('bdi','','autohome-maint-task'),car=el('bdi','','autohome-maint-car');
  const due=el('span','','autohome-maint-due'),secondary=el('span','','autohome-maint-condition');
  const action=el('button','','autohome-maint-action');action.type='button';
  const icon=el('span','','autohome-maint-icon');icon.setAttribute('aria-hidden','true');
  icon.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5a6 6 0 0 1-7.6 7.6l-7.5 7.5a2 2 0 0 1-2.8-2.8l7.5-7.5A6 6 0 0 1 18 2l-4 4 3 3Z"/></svg>';
  const arrow=el('span',ar?'‹':'›','autohome-maint-arrow');arrow.setAttribute('aria-hidden','true');
  const copy=el('span','','autohome-maint-copy');copy.append(title,task,car,due,secondary);
  action.append(icon,copy,arrow);
  card.classList.add('autohome-maintenance-card');card.replaceChildren(action);
  const dialog=el('dialog','','autohome-maint-detail');dialog.setAttribute('aria-label',label);
  const header=el('header','','cockpit-service-head');const heading=el('h2',label);const exit=el('button',t('إغلاق','Close'));exit.type='button';exit.onclick=()=>dialog.close();header.append(heading,exit);
  const details=el('div','','cockpit-maint-detail-body');const workshop=el('a',t('فتح ورشة الصيانات','Open maintenance workshop'),'cockpit-service-link');workshop.href='../index.html#/maintenance';
  dialog.append(header,details,workshop);document.body.append(dialog);
  let selected=null,v=null,active=true,stamp=0;
  const taskName=row=>{
   const smartRule=row.smartKey&&root.TablohSmart?.ruleFor(row.smartKey);
   if(smartRule)return ar?smartRule.ar:smartRule.en;
   const known=root.TablohSmart?.RULES?.find?.(rule=>rule.ar===row.type);
   return (!ar&&known?.en)||row.type||t('صيانة','Maintenance');
  };
  const carName=vehicle=>[vehicle?.make,vehicle?.model].filter(Boolean).join(' ')||vehicle?.name||'';
  const relative=(value,units)=>units==='km'?
   value<0?t('متأخرة '+num.format(-value)+' كم',num.format(-value)+' km overdue'):value===0?t('حان موعدها','Due now'):t('باقي '+num.format(value)+' كم',num.format(value)+' km left'):
   value<0?t('متأخرة '+num.format(-value)+' يوم',num.format(-value)+' days overdue'):value===0?t('موعدها اليوم','Due today'):t('بعد '+num.format(value)+' يوم','In '+num.format(value)+' days');
  function showDue(item){
   const day=item.date===null?'':fmt.format(item.date);
   const distance=item.km!==null?relative(item.km,'km'):item.odometer!==null?t('عند '+num.format(item.odometer)+' كم','At '+num.format(item.odometer)+' km'):'';
   if(item.days!==null&&(item.days<0&&(item.km===null||item.km>=0)||!distance))return [relative(item.days,'days'),distance||day];
   return [distance||day,day&&distance?t('أو '+day+'، أيهما أقرب','or '+day+', whichever comes first'):''];
  }
  async function refresh(){
   const version=++stamp,{vehicle,item,failed}=await readCurrent();
   if(!active||version!==stamp)return;
   selected=item;v=vehicle;
   card.dataset.maintenanceOverdue=String(!!item?.overdue);
   task.textContent=item?taskName(item.row):failed?t('الصيانة غير متاحة حاليًا','Maintenance unavailable'):vehicle?t('لا توجد صيانة مجدولة','No maintenance scheduled'):t('لا توجد مركبة نشطة','No active vehicle');
   car.textContent=vehicle?carName(vehicle):'';car.hidden=!car.textContent;
   const lines=item?showDue(item):['',''];
   due.textContent=lines[0];due.hidden=!lines[0];secondary.textContent=[lines[1],item?.row.estimated?t('تقديرية','Estimated'):''].filter(Boolean).join(' · ');secondary.hidden=!secondary.textContent;
   action.setAttribute('aria-label',[label,task.textContent,car.textContent,due.textContent,secondary.textContent].filter(Boolean).join('، '));
   if(dialog.open)renderDetails();
  }
  const parked=()=>!document.hidden&&document.body.dataset.drivingSafety!=='active'&&(document.body.dataset.runtime==='drive'?root.TablohCockpitLayout?.canEdit?.():root.TablohProHomeAppearance?.canEdit?.())===true;
  function renderDetails(){
   details.replaceChildren(el('h3',selected?taskName(selected.row):task.textContent||t('جارٍ قراءة الصيانة…','Loading maintenance…')));
   if(v)details.append(el('p',carName(v),'cockpit-maint-vehicle'));
   if(!selected)return;
   const [primary,secondary]=showDue(selected),rows=el('dl','','cockpit-maint-facts');
   const fact=(name,value)=>{const row=el('div');row.append(el('dt',name),el('dd',value));rows.append(row)};
   if(primary){const state=el('p',primary,'cockpit-maint-due');state.dataset.overdue=String(selected.overdue);details.append(state)}
   if(selected.date!==null)fact(t('الموعد','Scheduled date'),fmt.format(selected.date));
   if(selected.odometer!==null)fact(t('عداد الاستحقاق','Due odometer'),num.format(selected.odometer)+t(' كم',' km'));
   if(secondary)fact(t('شرط الاستحقاق','Due condition'),secondary);
   if(rows.childElementCount)details.append(rows);
   if(selected.row.estimated)details.append(el('p',t('موعد تقديري من الصيانة الذكية.','Estimated by smart maintenance.')));
   if(selected.row.workDescription)details.append(el('p',String(selected.row.workDescription)));
  }
  function openDetails(){if(!parked()||dialog.open)return;renderDetails();dialog.showModal()}
  action.onclick=openDetails;
  workshop.addEventListener('click',e=>{if(!parked())e.preventDefault()});
  const guard=()=>{if(dialog.open&&!parked())dialog.close()};
  const onSpeed=()=>root.queueMicrotask(guard);root.addEventListener('tabloh-speed-reading',onSpeed);document.addEventListener('tabloh-pro-layout-editability',guard);document.addEventListener('visibilitychange',guard);
  const safetyObserver=new root.MutationObserver(guard);safetyObserver.observe(document.body,{attributes:true,attributeFilter:['data-driving-safety']});
  const visible=()=>{if(!document.hidden)void refresh()};
  root.addEventListener('tabloh-active-vehicle',visible);root.addEventListener('focus',visible);root.addEventListener('pageshow',visible);
  document.addEventListener('visibilitychange',visible);
  const timer=root.setInterval(visible,60000);void refresh();
  const stop=()=>{active=false;safetyObserver.disconnect();root.removeEventListener('tabloh-speed-reading',onSpeed);document.removeEventListener('tabloh-pro-layout-editability',guard);document.removeEventListener('visibilitychange',guard);root.clearInterval(timer);root.removeEventListener('tabloh-active-vehicle',visible);root.removeEventListener('focus',visible);root.removeEventListener('pageshow',visible);document.removeEventListener('visibilitychange',visible);dialog.remove();card.classList.remove('autohome-maintenance-card');delete card.dataset.maintenanceOverdue};
  stop.open=openDetails;stop.dialog=dialog;return stop;
 };
})(globalThis);
