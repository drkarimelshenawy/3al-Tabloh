import {config} from './appcore-config.mjs';
export function maintenanceMessage(value,lang){
 if(value?.maintenance!==true)return '';
 return lang==='en'?'Service maintenance is in progress. Your local vehicle records and offline features remain available.':'توجد صيانة جارية للخدمات. بيانات مركباتك والوظائف المحلية بدون إنترنت ما زالت متاحة.';
}
export function renderMaintenance(doc,value){
 const app=doc.getElementById('app');if(!app)return false;
 const text=maintenanceMessage(value,doc.documentElement.lang);let notice=doc.getElementById('appcore-maintenance-notice');
 if(!text){notice?.remove();return false}
 if(!notice){notice=doc.createElement('aside');notice.id='appcore-maintenance-notice';notice.className='appcore-maintenance-notice';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');app.before(notice)}
 if(notice.textContent!==text)notice.textContent=text;
 return true;
}
if(typeof document!=='undefined'){
 const render=()=>renderMaintenance(document,config());
 globalThis.addEventListener('appcore-config-change',render);
 document.addEventListener('visibilitychange',render);
 // Expired cached configurations must stop showing maintenance even while offline.
 globalThis.setInterval(render,60000);
 if(typeof MutationObserver==='function')new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 render();
}
