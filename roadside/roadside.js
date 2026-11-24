/* Safety guidance only; no networking, persistent storage, geolocation or dialling. */
(function(){'use strict';
const answers={
 safe:{ar:'لو السيارة متوقفة بعيد عن المرور: خليك في مكان آمن، وشغّل إشارات الانتظار إذا لزم، ثم اطلب المساعدة من مزود موثوق. لا تبدأ فحصًا أو إصلاحًا إلا في مكان آمن.',en:'If safely stopped away from moving traffic: stay in a safe place, use hazard lights when appropriate, and contact a verified provider. Attempt checks only if safe.'},
 traffic:{ar:'لو وقفت في حارة مرور أو قريب من سرعة عالية: لا تدفع السيارة ولا تعبر الحارات. إذا كان الخروج غير آمن، ابقَ داخل السيارة بحزام الأمان وإشارات الانتظار، واتصل بالطوارئ المحلية. إذا كان الخروج آمنًا، ابتعد عن السيارة والطريق.',en:'If near fast traffic or stopped in a live lane: do not push or cross lanes. If exiting is unsafe, stay belted with hazard lights on and call local emergency services. If safe to exit, move well clear of the vehicle and traffic.'},
 hazard:{ar:'الدخان أو الحريق أو الإصابات حالة عاجلة: أوقف المحرك إن أمكن بأمان، وابتعد عن الخطر، واطلب الطوارئ المحلية فورًا. لا تقترب من تسرب وقود أو تحاول إصلاح مصدر الحريق. لا تحرك مصابًا إلا إذا كان بقاؤه يعرضه لخطر مباشر.',en:'Smoke, fire or injuries require urgent help: if safe, switch off the engine, move away from hazards and call local emergency services. Avoid fuel leaks and do not attempt fire repairs. Move an injured person only if they face immediate danger.'}
};
let lang='ar',selected='safe';try{lang=localStorage.getItem('3at-lang')==='en'?'en':'ar'}catch{}
const buttons=[...document.querySelectorAll('[data-case]')],advice=document.getElementById('advice');
function paint(){
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 for(const item of document.querySelectorAll('[data-ar][data-en]'))item.textContent=item.dataset[lang];
 for(const b of buttons){const active=b.dataset.case===selected;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active?'true':'false')}
 advice.textContent=answers[selected][lang];document.getElementById('language').textContent=lang==='ar'?'EN':'عربي';
 document.getElementById('copy').textContent=lang==='ar'?'نسخ رسالة المساعدة':'Copy help message';
 const placeholders={landmark:['شارع، طريق، علامة مميزة','Street, road or nearby landmark'],car:['الماركة والموديل','Make and model'],issue:['العرض أو لمبة التحذير','Symptoms or warning light']};
 for(const [key,values] of Object.entries(placeholders))document.getElementById(key).placeholder=values[lang==='ar'?0:1];
}
buttons.forEach(b=>b.addEventListener('click',()=>{selected=b.dataset.case;paint()}));
document.getElementById('language').addEventListener('click',()=>{lang=lang==='ar'?'en':'ar';try{localStorage.setItem('3at-lang',lang)}catch{}paint()});
document.getElementById('copy').addEventListener('click',async()=>{
 const location=document.getElementById('landmark').value.trim(),car=document.getElementById('car').value.trim(),issue=document.getElementById('issue').value.trim();
 const message=lang==='ar'?`طلب مساعدة على الطريق\nالموقع التقريبي: ${location||'غير محدد'}\nالسيارة: ${car||'غير محددة'}\nالوصف: ${issue||'غير محدد'}`:`Roadside help request\nApproximate location: ${location||'Not specified'}\nVehicle: ${car||'Not specified'}\nProblem: ${issue||'Not specified'}`;
 const result=document.getElementById('copy-result');
 try{if(!navigator.clipboard?.writeText)throw Error('clipboard-unavailable');await navigator.clipboard.writeText(message);result.textContent=lang==='ar'?'تم النسخ. أرسل الرسالة بنفسك إلى جهة موثوقة.':'Copied. Send it yourself to a verified provider.'}
 catch{result.textContent=lang==='ar'?'تعذر النسخ في هذا المتصفح. يمكنك نسخ التفاصيل يدويًا.':'Copy unavailable. You can copy your details manually.'}
});
paint();
})();