/* Launcher visibility only. Android and other launchers can still open these apps. */
(function(root){'use strict';
 const key='3al-tabloh:autohome:hidden:v1';
 function read(){try{const x=JSON.parse(root.localStorage.getItem(key)||'[]');return new Set(Array.isArray(x)?x.filter(p=>typeof p==='string'):[])}catch{return new Set()}}
 root.TablohHiddenApps={has:pkg=>read().has(pkg)};
 root.document?.addEventListener('DOMContentLoaded',()=>{
  const doc=root.document,panel=doc.getElementById('driveLauncherPanel');if(!panel)return;
  const en=doc.documentElement.lang==='en',say=(a,b)=>en?b:a;
  const details=doc.createElement('details'),summary=doc.createElement('summary'),status=doc.createElement('p'),list=doc.createElement('div');
  summary.textContent=say('إدارة التطبيقات المخفية','Manage hidden apps');
  status.textContent=say('الإخفاء من AutoHome فقط؛ لا يمنع فتح التطبيق خارجه. يمكن تفعيل الحماية بقفل الجهاز عند توفره.','Hiding affects AutoHome only. Apps can still open elsewhere. Device lock protection can be enabled when available.');
  details.append(summary,status,list);panel.append(details);
  let loading=false,authenticating=false,generation=0;
  function closeProtected(){generation++;details.open=false;list.replaceChildren()}
  const protect=doc.createElement('button'),protectionInfo=doc.createElement('p');protect.type='button';protect.textContent=say('تبديل حماية المخفي بقفل الجهاز','Toggle hidden-app protection');protectionInfo.setAttribute('role','status');panel.append(protect,protectionInfo);
  const showProtection=value=>{protectionInfo.textContent=value.enabled?say('حماية المخفي مفعّلة.','Hidden-app protection is enabled.'):say('حماية المخفي غير مفعّلة.','Hidden-app protection is off.')};
  const native=root.TablohDriveNative?.plugin('TablohDrive');if(native?.hiddenProtectionStatus)Promise.resolve(native.hiddenProtectionStatus()).then(showProtection).catch(()=>{protectionInfo.textContent=say('الحماية تحتاج جسر Android متوافقًا.','Protection requires a compatible Android bridge.')});
  protect.onclick=async()=>{
   if(doc.body.dataset.drivingSafety==='active')return;
   try{const plugin=root.TablohDriveNative?.plugin('TablohDrive');if(!plugin?.hiddenProtectionStatus||!plugin?.authenticateHidden||!plugin?.setHiddenProtection)throw Error('unavailable');
    const value=await plugin.hiddenProtectionStatus();if(!value.available)throw Error('device-lock-unavailable');
    await plugin.authenticateHidden();await plugin.setHiddenProtection({enabled:!value.enabled});showProtection({enabled:!value.enabled});details.open=false;list.replaceChildren();status.textContent=!value.enabled?say('حماية المخفي مفعلة','Hidden-app protection enabled'):say('حماية المخفي متوقفة','Hidden-app protection disabled');
   }catch{protectionInfo.textContent=status.textContent=say('تعذر تغيير الحماية. يلزم قفل جهاز متاح ومصادقة ناجحة.','Could not change protection. A device lock and successful authentication are required.')}
  };
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&!authenticating)closeProtected()});
  panel.addEventListener('toggle',()=>{if(!panel.open)closeProtected()});
  root.addEventListener('pagehide',closeProtected);

  details.addEventListener('toggle',async()=>{
   if(!details.open){generation++;list.replaceChildren();return}if(loading)return;
   const mark=++generation;loading=true;list.replaceChildren();
   try{
    const plugin=root.TablohDriveNative?.plugin('TablohDrive');
    if(!plugin?.listApps)throw Error('unavailable');
    if(!plugin.hiddenProtectionStatus)throw Error('protection-status-unavailable');
    const protection=await plugin.hiddenProtectionStatus();
    if(protection.enabled){authenticating=true;try{await plugin.authenticateHidden()}finally{authenticating=false}}
    if(mark!==generation||!details.open||!panel.open||doc.hidden){closeProtected();return}
    const response=await plugin.listApps(),hidden=read();
    if(mark!==generation||!details.open||!panel.open||doc.hidden){closeProtected();return}
    for(const app of response.apps||[]){
     if(typeof app.packageName!=='string'||typeof app.label!=='string')continue;
     const label=doc.createElement('label'),input=doc.createElement('input');input.type='checkbox';input.checked=hidden.has(app.packageName);
     label.append(input,doc.createTextNode(app.label));list.append(label);
     input.onchange=()=>{
      if(mark!==generation||!details.open||!panel.open||doc.hidden||doc.body.dataset.drivingSafety==='active'){input.checked=!input.checked;return}
      const next=read();if(input.checked)next.add(app.packageName);else next.delete(app.packageName);
      try{root.localStorage.setItem(key,JSON.stringify([...next]));root.dispatchEvent(new Event('tabloh-hidden-apps'))}
      catch{input.checked=!input.checked;status.textContent=say('تعذر حفظ الإخفاء.','Could not save visibility.')}
     };
    }
   }catch{list.replaceChildren();details.open=false;status.textContent=say('لم تُفتح إدارة المخفي. تحقق من نسخة Android وقفل الجهاز أو أعد المصادقة.','Hidden settings were not opened. Check Android support/device lock or authenticate again.')}
   finally{loading=false}
  });
 });
})(typeof globalThis!=='undefined'?globalThis:this);
