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
  status.textContent=say('الإخفاء من AutoHome فقط؛ لا يمنع فتح التطبيق خارجه. حماية هذه القائمة بالقفل غير متاحة في هذه النسخة.','Hiding affects AutoHome only. Apps can still open elsewhere. Lock protection is unavailable in this build.');
  details.append(summary,status,list);panel.append(details);
  let loading=false;
  details.addEventListener('toggle',async()=>{
   if(!details.open||loading)return;
   loading=true;list.replaceChildren();
   try{
    const plugin=root.TablohDriveNative?.plugin('TablohDrive');
    if(!plugin?.listApps)throw Error('unavailable');
    const response=await plugin.listApps(),hidden=read();
    for(const app of response.apps||[]){
     if(typeof app.packageName!=='string'||typeof app.label!=='string')continue;
     const label=doc.createElement('label'),input=doc.createElement('input');input.type='checkbox';input.checked=hidden.has(app.packageName);
     label.append(input,doc.createTextNode(app.label));list.append(label);
     input.onchange=()=>{
      if(doc.body.dataset.drivingSafety==='active'){input.checked=!input.checked;return}
      const next=read();if(input.checked)next.add(app.packageName);else next.delete(app.packageName);
      try{root.localStorage.setItem(key,JSON.stringify([...next]));root.dispatchEvent(new Event('tabloh-hidden-apps'))}
      catch{input.checked=!input.checked;status.textContent=say('تعذر حفظ الإخفاء.','Could not save visibility.')}
     };
    }
   }catch{status.textContent=say('إدارة التطبيقات تحتاج نسخة Android متوافقة.','App management requires compatible Android.')}
   finally{loading=false}
  });
 });
})(typeof globalThis!=='undefined'?globalThis:this);
