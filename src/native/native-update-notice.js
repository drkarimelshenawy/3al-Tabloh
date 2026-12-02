'use strict';
// Standalone Android modules (including AutoHome): return to the existing main-app
// update page only after a server-validated notice. Embedded modules stay untouched.
(function(w,d){
 if(w.top!==w)return;
 let reading=false,again=false;
 const check=async()=>{
  const plugin=w.Capacitor?.Plugins?.TablohAppCore;
  if(d.visibilityState==='hidden'||!plugin?.readUpdateNotice)return;
  if(reading){again=true;return}
  reading=true;
  try{
   const result=await plugin.readUpdateNotice({consume:false});
   if(Number.isSafeInteger(result?.code)&&result.code>0)w.location.replace('../index.html');
  }catch{}finally{reading=false;if(again){again=false;check()}}
 };
 const start=()=>{
  const plugin=w.Capacitor?.Plugins?.TablohAppCore;
  Promise.resolve(plugin?.addListener?.('appcoreUpdateNotice',check)).catch(()=>{});
  Promise.resolve(w.Capacitor?.Plugins?.App?.addListener?.('appStateChange',state=>{if(state.isActive)check()})).catch(()=>{});
  d.addEventListener('visibilitychange',()=>{if(d.visibilityState==='visible')check()});
  check();
 };
 w.addEventListener('load',start,{once:true});
})(window,document);
