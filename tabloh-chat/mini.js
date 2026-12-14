'use strict';
const app=window.Telegram?.WebApp, status=document.getElementById('status'),reports=document.getElementById('reports'),refresh=document.getElementById('refresh');
const labels={status:'المركبة',maintenance:'الصيانة',fuel:'الوقود',expenses:'المصروفات',reports:'التقارير',alerts:'التنبيهات',trips:'الرحلات',diagnostics:'آخر فحص OBD'};
async function load(){
 reports.replaceChildren();refresh.disabled=true;
 if(!app?.initData){status.textContent='افتح هذه الواجهة من بوت @TablohChatBot.';return;}
 try{const r=await fetch('https://tabloh-chat.dr-karimelshenawy.workers.dev/tabloh-chat-api/mini-summary',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:app.initData}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
 if(r.status===401){status.textContent='انتهت الجلسة. أغلق الواجهة وافتحها من البوت مرة أخرى.';return;}
 if(r.status===403){status.textContent='اربط حسابك من التطبيق أولاً.';return;}
 if(!r.ok)throw Error('unavailable');const data=await r.json();status.textContent=data.syncedAt?'آخر مزامنة: '+new Date(data.syncedAt).toLocaleString('ar-EG'):'لا توجد بيانات متزامنة.';
 for(const [key,label] of Object.entries(labels)){if(typeof data.reports?.[key]!=='string')continue;const card=document.createElement('article'),h=document.createElement('h2'),p=document.createElement('p');h.textContent=label;p.textContent=data.reports[key];card.append(h,p);reports.append(card);}
 }catch{status.textContent='الخدمة غير متاحة حالياً.';}finally{refresh.disabled=false;}
}
app?.ready();refresh.addEventListener('click',()=>void load());void load();
