/* Cockpit-only service navigation; all vehicle/maintenance/OBD data remain owned by existing controllers. */
(function(root){'use strict';
 const panes=['connection','live','diagnostics','recordings'];
 function allowedPane(requested,locked){return locked?'live':panes.includes(requested)?requested:'connection'}
 function vehicleLabel(v){return [v?.make,v?.model,v?.year].filter(Boolean).join(' ')||v?.name||''}
 if(typeof module==='object'&&module.exports){module.exports={panes,allowedPane,vehicleLabel};return}
 const d=root.document;if(!d)return;
 const t=(ar,en)=>d.documentElement.lang==='en'?en:ar;
 const make=(tag,cls,text)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 const button=(label,cls)=>{const n=make('button',cls,label);n.type='button';return n};
 const parked=()=>!d.hidden&&d.body.dataset.drivingSafety!=='active'&&(d.body.dataset.runtime==='drive'?root.TablohCockpitLayout?.canEdit?.():root.TablohProHomeAppearance?.canEdit?.())===true;
 const runtime=()=>['drive','autohome'].includes(d.body?.dataset.runtime);
 let garage,garageStatus,garageList,garageManage,garageOpener,readGeneration=0,selecting=false,maintenanceStop=null,obdSelect=null;
 function closeGarage(){if(garage?.open)garage.close()}
 function buildGarage(){
  if(garage)return;
  garage=make('dialog','cockpit-service-dialog');garage.setAttribute('aria-labelledby','cockpitGarageTitle');
  const header=make('header','cockpit-service-head'),title=make('h2','',t('مركباتي','My vehicles'));title.id='cockpitGarageTitle';
  const close=button(t('إغلاق','Close'));close.onclick=closeGarage;header.append(title,close);
  garageStatus=make('p','cockpit-service-status');garageStatus.setAttribute('role','status');
  garageList=make('div','cockpit-vehicle-list');garageList.setAttribute('role','group');garageList.setAttribute('aria-label',t('اختيار المركبة النشطة','Choose active vehicle'));
  garageManage=make('a','cockpit-service-link',t('إدارة المركبات في الجراج الكامل','Manage vehicles in full Garage'));garageManage.href='../index.html#/cars';
  garageManage.addEventListener('click',e=>{if(!parked()||selecting)e.preventDefault()});
  garage.append(header,garageStatus,garageList,garageManage);d.body.append(garage);
  garage.addEventListener('close',()=>{readGeneration++;garageOpener?.focus?.({preventScroll:true});garageOpener=null});
 }
 async function refreshGarage(){
  if(!garage?.open)return;const generation=++readGeneration,api=root.TablohActiveVehicle;let db;
  garageList.replaceChildren();garageStatus.textContent=t('جارٍ تحميل المركبات…','Loading vehicles…');garageManage.href='../index.html#/cars';
  try{
   if(!api)throw Error('garage-unavailable');try{db=await api.open()}catch(e){if(!e.garageNotInitialized)throw e;}
   const {vehicles,active}=db?await api.list(db):{vehicles:[],active:null};
   if(generation!==readGeneration||!garage.open)return;
   garageStatus.textContent=vehicles.length?t('اختر المركبة النشطة للوحة القيادة.','Choose the active cockpit vehicle.'):t('لا توجد مركبات بعد. أضف مركبة من الجراج الكامل.','No vehicles yet. Add one in the full Garage.');
   for(const v of vehicles){
    const selected=v.id===active?.id,row=button('','cockpit-vehicle-row');row.setAttribute('aria-pressed',String(selected));row.disabled=selecting||!parked();
    const name=make('bdi','cockpit-vehicle-name',vehicleLabel(v)||t('مركبة','Vehicle'));
    const state=make('span','cockpit-vehicle-state',selected?t('نشطة','Active'):t('اختيار','Select'));
    row.append(name,state);row.onclick=()=>{if(!selected)void chooseVehicle(v.id,active?.id)};garageList.append(row);
   }
  }catch{if(generation===readGeneration&&garage.open)garageStatus.textContent=t('تعذرت قراءة المركبات. حاول من الجراج الكامل.','Could not load vehicles. Try the full Garage.');}
  finally{db?.close()}
 }
 async function chooseVehicle(id,prior){
  if(selecting||!parked()||!garage?.open)return;
  const event=new root.CustomEvent('tabloh-before-vehicle-change',{cancelable:true,detail:{from:prior,to:id}});
  if(!root.dispatchEvent(event)){garageStatus.textContent=t('افصل OBD قبل تبديل المركبة.','Disconnect OBD before changing vehicle.');return}
  selecting=true;garageList.querySelectorAll('button').forEach(b=>b.disabled=true);garageStatus.textContent=t('جارٍ حفظ الاختيار…','Saving selection…');let db,failed='';
  try{const api=root.TablohActiveVehicle;db=await api.open();if(!parked()||!garage.open)return;await api.select(db,id);}
  catch(e){failed=e.message==='active-trip-vehicle-locked'?t('أنهِ الرحلة قبل تبديل المركبة.','Finish the active trip before changing vehicle.'):e.message==='active-obd-vehicle-locked'?t('افصل OBD قبل تبديل المركبة.','Disconnect OBD before changing vehicle.'):t('تعذر حفظ الاختيار.','Could not save selection.');}
  finally{db?.close();selecting=false;if(garage?.open){await refreshGarage();if(failed&&garage.open)garageStatus.textContent=failed}}
 }
 function openGarage(trigger){if(!runtime()||!parked())return false;buildGarage();if(garage.open)return true;garageOpener=trigger||d.activeElement;garage.showModal();void refreshGarage();return true}
 function openMaintenance(){
  if(!runtime()||!parked()||maintenanceStop)return false;
  const factory=root.TablohAutoHomeCards?.maintenance;if(typeof factory!=='function')return false;
  const card=make('article','');const stop=factory(card);if(typeof stop?.open!=='function'){stop?.();return false}
  maintenanceStop=stop;stop.dialog.addEventListener('close',()=>{if(maintenanceStop===stop){maintenanceStop=null;stop()}},{once:true});
  stop.open();if(!stop.dialog.open){maintenanceStop=null;stop();return false}return true;
 }
 function openObd(pane='connection'){
  const panel=d.getElementById('obdWifi');if(!runtime()||!panel)return false;
  panel.open=true;obdSelect?.(pane,true);return true;
 }
 function organizeObd(){
  const panel=d.getElementById('obdWifi'),inner=panel?.querySelector('.obd-inner'),results=d.getElementById('obdResults');if(!inner||!results||obdSelect)return;
  const toolbar=make('div','cockpit-obd-tabs');toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label',t('أقسام OBD','OBD sections'));
  const names={connection:t('الاتصال','Connection'),live:t('القراءات','Live data'),diagnostics:t('الفحص والسجل','Scan & history'),recordings:t('التسجيلات','Recordings')};
  let selected='connection',requested=null;const buttons=new Map();
  const lock=()=>panel.classList.contains('obd-driving')||d.body.dataset.drivingSafety==='active';
  const select=(next,onOpen=false)=>{if(onOpen)requested=next;selected=allowedPane(next,lock());panel.dataset.obdWorkspace=selected;for(const [id,b] of buttons){b.setAttribute('aria-pressed',String(id===selected));b.disabled=lock()&&id!=='live'}return selected;};
  for(const id of panes){const b=button(names[id]);b.onclick=()=>select(id);toolbar.append(b);buttons.set(id,b)}
  inner.prepend(toolbar);
  const assign=(n,...ids)=>{if(n)n.dataset.obdPanes=ids.join(' ')};
  // Tag existing nodes instead of moving or duplicating any controller-owned control.
  for(const n of inner.querySelectorAll(':scope > .obd-entry-head,:scope > .obd-warning,:scope > .obd-transport-box,:scope > .obd-fields,:scope > .obd-device-fields,:scope > .obd-adapter-test'))assign(n,'connection');
  assign(panel.querySelector(':scope > .obd-reconnect'),'connection');
  assign(panel.querySelector(':scope > .obd-advanced'),'diagnostics');
  const groups=[...results.querySelectorAll(':scope > .obd-sensor-group')];assign(groups[0],'live','diagnostics');assign(groups[1],'live');
  for(const n of results.querySelectorAll(':scope > .obd-dashboard-groups,:scope > .obd-sensor-hint,:scope > .obd-coverage'))assign(n,'live');
  const charts=[...results.querySelectorAll(':scope > .obd-chart')];assign(charts[0],'live');assign(charts[1],'recordings');
  // The health shortcut still invokes the actual diagnostic action; reveal its result pane first.
  groups[0]?.querySelector('button')?.addEventListener('click',()=>select('diagnostics'),true);
  obdSelect=select;select('connection');
  new root.MutationObserver(()=>select(selected)).observe(panel,{attributes:true,attributeFilter:['class']});
  new root.MutationObserver(()=>select(selected)).observe(d.body,{attributes:true,attributeFilter:['data-driving-safety']});
  panel.addEventListener('toggle',()=>{if(panel.open){const target=requested;requested=null;select(target|| (lock()?'live':panel.querySelector('.obd-connection-pill[data-connection=connected]')?'live':'connection'))}else requested=null});
 }
 function guard(){if(!parked()){closeGarage();if(maintenanceStop){const stop=maintenanceStop;maintenanceStop=null;stop.dialog.close();stop()}}}
 root.TablohServiceWindows=Object.freeze({openGarage,openMaintenance,openObd});
 d.addEventListener('tabloh-cockpit-ready',()=>{if(runtime())organizeObd()},{once:true});
 root.addEventListener('tabloh-active-vehicle',()=>{if(!selecting&&garage?.open)void refreshGarage()});
 root.addEventListener('tabloh-speed-reading',()=>root.queueMicrotask(guard));d.addEventListener('tabloh-pro-layout-editability',guard);d.addEventListener('visibilitychange',guard);root.addEventListener('pagehide',()=>{closeGarage();if(maintenanceStop){const stop=maintenanceStop;maintenanceStop=null;stop.dialog.close();stop()}});
 new root.MutationObserver(guard).observe(d.body,{attributes:true,attributeFilter:['data-driving-safety']});
})(typeof globalThis!=='undefined'?globalThis:this);
