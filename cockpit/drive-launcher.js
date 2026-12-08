/* 3al-Tabloh AutoHome is the optional launcher; 3al-Tabloh Drive Mode remains in-app. */
(function(root){
 'use strict';
 const plugin=()=>root.TablohDriveNative?.plugin('TablohDrive')||root.Capacitor?.Plugins?.TablohDrive;
 async function init(){
  const panel=root.document?.getElementById('driveLauncherPanel');
  if(!panel)return;
  const status=panel.querySelector('[data-drive-status]');
  const action=panel.querySelector('[data-drive-open]');
  const refresh=panel.querySelector('[data-drive-refresh]');
  const english=root.document.documentElement.lang==='en';
  const say=(ar,en)=>english?en:ar;
  const available=mode=>root.TablohManagement?.allowed(mode)!==false;
  const launcherAllowed=()=>available('autohome');
  const supported=()=>!!(root.Capacitor?.isNativePlatform?.()&&plugin()?.status&&plugin()?.openHomeSettings);
  let generation=0, settingsPending=false, refreshTimer;
  async function load(){
   const current=++generation;
   [status,action,refresh].forEach(node=>{node.hidden=!launcherAllowed()});
   panel.querySelectorAll?.('.config-inside>p[data-ar]').forEach(node=>{node.hidden=!launcherAllowed()});
   const title=panel.querySelector(':scope>summary>span[data-ar]');
   if(title)title.textContent=launcherAllowed()?(english?title.dataset.en:title.dataset.ar):say('اختصار الشاشة الرئيسية','Home screen shortcut');
   action.disabled=settingsPending||!supported()||!launcherAllowed();
   if(!launcherAllowed())return;
   if(!supported()){
    status.textContent=say('تعيين الواجهة الرئيسية متاح داخل نسخة Android على الأجهزة المدعومة فقط. وضع القيادة داخل التطبيق يعمل دون تعيين Home.','HOME selection requires the Android version and a compatible device. In-app driving remains available.');
    return;
   }
   status.textContent=say('جارٍ قراءة الواجهة الحالية…','Checking selected HOME app…');
   try{
    const result=await plugin().status();
    if(current!==generation||settingsPending)return;
    status.textContent=result?.isDefault?say('3al-Tabloh AutoHome هي الواجهة الرئيسية الحالية.','3al-Tabloh AutoHome is currently the selected HOME app.'):say('اختر 3al-Tabloh AutoHome من إعدادات الواجهة الرئيسية للجهاز.','Choose 3al-Tabloh AutoHome in the device HOME settings.');
   }catch{
    if(current!==generation||settingsPending)return;
    status.textContent=say('تعذر معرفة الواجهة الحالية؛ يمكنك فتح إعدادات Android.','Could not determine the current HOME app. Open Android settings to check.');
   }
  }
  action.addEventListener('click',async()=>{
   if(!supported()||settingsPending||!launcherAllowed())return;
   if(!root.confirm(say('فتح اختيار واجهة Home في Android؟ يمكنك استعادة اللانشر السابق من الشاشة نفسها.','Open Android HOME selection? You can restore your previous launcher there.')))return;
   settingsPending=true;generation++;action.disabled=true;
   try{await plugin().openHomeSettings();}
   catch{status.textContent=say('الجهاز لا يوفر شاشة اختيار Home القياسية. افتح إعدادات التطبيقات يدويًا.','Device HOME settings are unavailable. Check Android app settings manually.');}
   finally{settingsPending=false;action.disabled=!supported()||!launcherAllowed();}
  });
  refresh.addEventListener('click',()=>{void load()});
  const doc=root.document;
  const key='3al-tabloh:autohome:setup:v1';
  const nativeSetup=()=>root.Capacitor?.isNativePlatform?.()&&plugin()?.shortcutSetupStatus&&plugin()?.pinCockpitShortcut;
  const parked=()=>doc.body?.dataset.drivingSafety!=='active';
  const mode=()=>doc.body?.dataset.runtime==='autohome'?'autohome':'drive';
  let setup, setupStatus, homeAction, notificationAction, setupBusy=false, pinBusy=false, autoOffered=false;
  function make(tag,label){
   const el=doc.createElement(tag);
   if(label)el.textContent=label;
   if(tag==='button')el.type='button';
   return el;
  }
  function snooze(){autoOffered=true;try{root.sessionStorage.setItem(key,'skip')}catch{}}
  function never(){try{root.localStorage.setItem(key,'never')}catch{}snooze()}
  function done(){
   if(autoOffered)return true;
   try{if(root.localStorage.getItem(key)==='never')return true}catch{}
   try{return root.sessionStorage.getItem(key)==='skip'}catch{return false}
  }
  async function refreshSetup(){
   if(!setup?.open)return;
   try{
    const bridge=plugin();
    const [home,options]=await Promise.all([bridge.status(),bridge.shortcutSetupStatus()]);
    if(!setup.open)return;
    homeAction.disabled=setupBusy||home?.isDefault===true;
    homeAction.textContent=home?.isDefault===true?say('AutoHome هو اللانشر الحالي','AutoHome is your current launcher'):say('تعيين AutoHome كلانشر رئيسي','Make AutoHome the default launcher');
    notificationAction.disabled=setupBusy||options?.notificationsAllowed===true;
    notificationAction.textContent=options?.notificationsAllowed===true?say('الإشعارات مفعّلة','Notifications are enabled'):say('السماح بالإشعارات','Allow notifications');
   }catch{}
  }
  function setupDialog(){
   if(setup)return setup;
   setup=make('dialog');setup.className='precision-action-dialog';setup.id='tablohAutoHomeSetup';
   const header=make('header');header.className='cockpit-dialog-heading';
   const heading=make('h2',say('إعداد AutoHome','AutoHome setup'));
   heading.id='tablohAutoHomeSetupTitle';setup.setAttribute('aria-labelledby',heading.id);
   const skip=make('button',say('تخطي الآن','Skip for now'));skip.className='precision-action-close';
   skip.addEventListener('click',()=>setup.close());
   header.append(heading,skip);
   const message=make('p',say('الاختيارات دي اختيارية. AutoHome يفتح من الاختصار حتى لو مش اللانشر الرئيسي.','Both choices are optional. The AutoHome shortcut works without changing your default launcher.'));
   homeAction=make('button',say('تعيين AutoHome كلانشر رئيسي','Make AutoHome the default launcher'));
   notificationAction=make('button',say('السماح بالإشعارات','Allow notifications'));
   const notes=make('p',say('اختيار ملفات الموسيقى إذن للملف المحدد فقط. الموقع يُطلب لما تستخدم الملاحة، مش دلوقتي.','The file picker grants access to selected audio only. Location is requested when you use navigation, not here.'));
   setupStatus=make('p');setupStatus.setAttribute('role','status');
   const stopReminders=make('button',say('لا تذكرني مرة أخرى','Don’t remind me again'));
   stopReminders.setAttribute('data-drive-setup-no-remind','');
   stopReminders.addEventListener('click',()=>{never();setup.close()});
   setup.append(header,message,homeAction,notificationAction,notes,setupStatus,stopReminders);doc.body.append(setup);
   setup.addEventListener('close',snooze);
   const optional=async (kind)=>{
    if(setupBusy||!parked()||!launcherAllowed())return;
    setupBusy=true;homeAction.disabled=notificationAction.disabled=true;
    try{
     const bridge=plugin();
     if(kind==='home'){
      const state=await (bridge.requestLauncherRole?bridge.requestLauncherRole():bridge.openHomeSettings());
      setupStatus.textContent=state?.isDefault?say('تم اختيار AutoHome.','AutoHome is selected.'):say('تقدر تكمل حتى لو ما غيّرتش اللانشر.','You can continue without changing the default launcher.');
     }else{
      const state=await bridge.requestLauncherNotifications();
      setupStatus.textContent=state?.allowed?say('الإشعارات مفعّلة.','Notifications are enabled.'):say('تقدر تكمل من غير إشعارات.','You can continue without notifications.');
     }
    }catch{setupStatus.textContent=say('الخيار مش متاح دلوقتي. تقدر تكمل أو تغيّره لاحقًا من إعدادات Android.','This option is unavailable right now. Continue or change it later in Android settings.');}
    finally{setupBusy=false;homeAction.disabled=notificationAction.disabled=false;void refreshSetup()}
   };
   homeAction.addEventListener('click',()=>void optional('home'));
   notificationAction.addEventListener('click',()=>void optional('notifications'));
   return setup;
  }
  function openSetup(){
   if(!launcherAllowed()||!nativeSetup()||!plugin()?.requestLauncherNotifications||!parked()||!doc.createElement)return;
   if(doc.querySelector('dialog[open]')||doc.getElementById('tabloh-startup')||doc.documentElement.dataset?.cockpitIntro==='playing')return;
   const dialog=setupDialog();
   try{dialog.showModal();autoOffered=true;void refreshSetup()}catch{}
  }
  if(doc.createElement&&nativeSetup()){
   const pin=make('button');pin.setAttribute('data-drive-pin-shortcut','');
   const details=make('button',say('إعداد AutoHome والأذونات','AutoHome setup and permissions'));
   const pinStatus=make('p');pinStatus.setAttribute('role','status');
   (panel.querySelector('.config-inside')||panel).append(pin,details,pinStatus);
   const loadPin=async()=>{
    pin.textContent=mode()==='autohome'?say('إضافة اختصار AutoHome للشاشة الرئيسية','Add AutoHome shortcut to Home screen'):say('إضافة اختصار Drive Mode للشاشة الرئيسية','Add Drive Mode shortcut to Home screen');
    pin.disabled=true;pin.hidden=!available(mode());details.hidden=!launcherAllowed();
    if(!available(mode()))return;
    try{
     const result=await plugin().shortcutSetupStatus();
     pin.disabled=pinBusy||!result?.pinSupported||!parked();
     if(!result?.pinSupported)pinStatus.textContent=say('اللانشر الحالي لا يدعم تثبيت اختصار من داخل التطبيق.','The current launcher does not support pinning shortcuts from this app.');
    }catch{pinStatus.textContent=say('تعذر معرفة دعم اختصارات الشاشة الرئيسية.','Could not check Home screen shortcut support.')}
   };
   pin.addEventListener('click',async()=>{
    if(pinBusy||!parked()||!available(mode()))return;
    pinBusy=true;pin.disabled=true;
    try{await plugin().pinCockpitShortcut({mode:mode()});pinStatus.textContent=say('كمّل التأكيد من شاشة Android لإضافة الاختصار.','Confirm the launcher prompt on Android to add the shortcut.');}
    catch{pinStatus.textContent=say('تعذر طلب الاختصار من اللانشر الحالي.','Could not request a shortcut from the current launcher.')}
    finally{pinBusy=false;void loadPin()}
   });
   details.setAttribute('data-drive-setup-details','');
   details.addEventListener('click',openSetup);
   root.addEventListener('tabloh-management-change',()=>{if(!launcherAllowed()&&setup?.open)setup.close();void loadPin()});
   panel.addEventListener('toggle',()=>{if(panel.open)void loadPin()});
   doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='visible'){if(panel.open)void loadPin();void refreshSetup()}});
   let offerPending=false;
   const offer=async()=>{
    if(root.TablohCockpitGuide?.ownsFirstRun)return;
    if(offerPending||mode()!=='autohome'||done()||!parked()||doc.visibilityState!=='visible')return;
    if(doc.getElementById('tabloh-startup')||doc.documentElement.dataset?.cockpitIntro==='playing')return;
    offerPending=true;
    try{
     const [role,capabilities]=await Promise.all([plugin().status(),plugin().shortcutSetupStatus()]);
     if(role?.isDefault&&capabilities?.notificationsAllowed)return;
     if(mode()==='autohome'&&!done()&&doc.visibilityState==='visible')openSetup();
    }catch{}finally{offerPending=false}
   };
   doc.addEventListener('tabloh-startup-complete',offer);
   root.setTimeout(offer,120);
   root.setTimeout(offer,2100);
   root.setTimeout(offer,4200);
  }
  const refreshOnReturn=()=>{
   if(root.document.visibilityState!=='visible'||settingsPending)return;
   root.clearTimeout(refreshTimer);
   refreshTimer=root.setTimeout(()=>void load(),100);
  };
  root.document.addEventListener('visibilitychange',refreshOnReturn);
  root.addEventListener('focus',refreshOnReturn);
  root.addEventListener('pageshow',e=>{if(e.persisted)refreshOnReturn()});
  panel.addEventListener('toggle',()=>{if(panel.open)refreshOnReturn()});
  root.addEventListener('tabloh-management-change',()=>void load());
  await load();
 }
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{void init()});
})(typeof globalThis!=='undefined'?globalThis:this);
