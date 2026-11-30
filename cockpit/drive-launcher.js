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
  const supported=()=>!!(root.Capacitor?.isNativePlatform?.()&&plugin()?.status&&plugin()?.openHomeSettings);
  async function load(){
   action.disabled=!supported();
   if(!supported()){
    status.textContent=say('تعيين الواجهة الرئيسية متاح داخل نسخة Android على الأجهزة المدعومة فقط. وضع القيادة داخل التطبيق يعمل دون تعيين Home.','HOME selection requires the Android version and a compatible device. In-app driving remains available.');
    return;
   }
   status.textContent=say('جارٍ قراءة الواجهة الحالية…','Checking selected HOME app…');
   try{
    const result=await plugin().status();
    status.textContent=result?.isDefault?say('3al-Tabloh AutoHome هي الواجهة الرئيسية الحالية.','3al-Tabloh AutoHome is currently the selected HOME app.'):say('اختر 3al-Tabloh AutoHome من إعدادات الواجهة الرئيسية للجهاز.','Choose 3al-Tabloh AutoHome in the device HOME settings.');
   }catch{
    status.textContent=say('تعذر معرفة الواجهة الحالية؛ يمكنك فتح إعدادات Android.','Could not determine the current HOME app. Open Android settings to check.');
   }
  }
  action.addEventListener('click',async()=>{
   if(!supported())return;
   if(!root.confirm(say('فتح اختيار واجهة Home في Android؟ يمكنك استعادة اللانشر السابق من الشاشة نفسها.','Open Android HOME selection? You can restore your previous launcher there.')))return;
   action.disabled=true;
   try{await plugin().openHomeSettings();}
   catch{status.textContent=say('الجهاز لا يوفر شاشة اختيار Home القياسية. افتح إعدادات التطبيقات يدويًا.','Device HOME settings are unavailable. Check Android app settings manually.');}
   finally{action.disabled=false;}
  });
  refresh.addEventListener('click',()=>{void load()});
  root.document.addEventListener('visibilitychange',()=>{if(root.document.visibilityState==='visible')void load()});
  await load();
 }
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{void init()});
})(typeof globalThis!=='undefined'?globalThis:this);
