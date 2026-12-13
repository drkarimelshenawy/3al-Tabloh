/* Batoul Apps Adhan 4.4.6 (MIT); Egyptian method at the saved place, not ESA official tables. */
(function(root){
'use strict';
const key='3al-tabloh:autohome:prayer-place:v1',tz='Africa/Cairo';
const names=['fajr','dhuhr','asr','maghrib','isha'];
const cities=[
 ['cairo','القاهرة','Cairo',30.0444,31.2357],['alexandria','الإسكندرية','Alexandria',31.2001,29.9187],
 ['giza','الجيزة','Giza',30.0131,31.2089],['mansoura','المنصورة','Mansoura',31.0419,31.3785],
 ['tanta','طنطا','Tanta',30.7865,31.0004],['zagazig','الزقازيق','Zagazig',30.5877,31.502],
 ['damietta','دمياط','Damietta',31.4165,31.8133],['port-said','بورسعيد','Port Said',31.2565,32.2841],
 ['ismailia','الإسماعيلية','Ismailia',30.6043,32.2723],['suez','السويس','Suez',29.9668,32.5498],
 ['fayoum','الفيوم','Fayoum',29.3084,30.8428],['beni-suef','بني سويف','Beni Suef',29.0661,31.0994],
 ['minya','المنيا','Minya',28.1099,30.7503],['assiut','أسيوط','Assiut',27.1809,31.1837],
 ['sohag','سوهاج','Sohag',26.5569,31.6948],['qena','قنا','Qena',26.1551,32.716],
 ['luxor','الأقصر','Luxor',25.6872,32.6396],['aswan','أسوان','Aswan',24.0889,32.8998],
 ['hurghada','الغردقة','Hurghada',27.2579,33.8116],['sharm','شرم الشيخ','Sharm el-Sheikh',27.9158,34.3300],
 ['arish','العريش','Arish',31.1320,33.8022],['marsa-matrouh','مرسى مطروح','Marsa Matrouh',31.3543,27.2373],
 ['kharga','الخارجة','Kharga',25.439,30.5586],['siwa','سيوة','Siwa',29.2032,25.5195],
 // Additional governorate seats: GeoNames Egypt populated-place coordinates.
 ['damanhur','دمنهور','Damanhur',31.03408,30.46823],['kafr-el-sheikh','كفر الشيخ','Kafr El Sheikh',31.11174,30.93991],
 ['shibin-el-kom','شبين الكوم','Shibin El Kom',30.55258,31.00904],['banha','بنها','Banha',30.45977,31.18420]
];
const governorates={
 cairo:['القاهرة','Cairo'],alexandria:['الإسكندرية','Alexandria'],giza:['الجيزة','Giza'],
 mansoura:['الدقهلية','Dakahlia'],tanta:['الغربية','Gharbia'],zagazig:['الشرقية','Sharqia'],
 damietta:['دمياط','Damietta'],'port-said':['بورسعيد','Port Said'],ismailia:['الإسماعيلية','Ismailia'],suez:['السويس','Suez'],
 fayoum:['الفيوم','Fayoum'],'beni-suef':['بني سويف','Beni Suef'],minya:['المنيا','Minya'],
 assiut:['أسيوط','Assiut'],sohag:['سوهاج','Sohag'],qena:['قنا','Qena'],luxor:['الأقصر','Luxor'],aswan:['أسوان','Aswan'],
 hurghada:['البحر الأحمر','Red Sea'],sharm:['جنوب سيناء','South Sinai'],arish:['شمال سيناء','North Sinai'],
 'marsa-matrouh':['مطروح','Matrouh'],kharga:['الوادي الجديد','New Valley'],siwa:['مطروح','Matrouh'],
 damanhur:['البحيرة','Beheira'],'kafr-el-sheikh':['كفر الشيخ','Kafr El Sheikh'],
 'shibin-el-kom':['المنوفية','Monufia'],banha:['القليوبية','Qalyubia']
};
const dayFormat=new Intl.DateTimeFormat('en-CA-u-nu-latn',{timeZone:tz,year:'numeric',month:'numeric',day:'numeric'});
function normalize(p){
 if(p?.kind==='city'){const c=cities.find(c=>c[0]===p.id);return c?{kind:'city',id:c[0],lat:c[3],lng:c[4]}:null;}
 if(p?.kind==='gps'&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=22&&p.lat<=32&&p.lng>=24.5&&p.lng<=37)
  return {kind:'gps',lat:Math.round(p.lat*1000)/1000,lng:Math.round(p.lng*1000)/1000};
 return null;
}
function egyptDay(now){
 const parts=Object.fromEntries(dayFormat.formatToParts(now).map(p=>[p.type,p.value]));
 return {year:Number(parts.year),month:Number(parts.month),day:Number(parts.day)};
}
function snapshot(adhan,p,now=new Date()){
 if(!adhan?.PrayerTimes||!p)return null;
 const {year,month,day}=egyptDay(now);
 // Adhan reads the host Date's local calendar fields, not its instant.
 // Compute the wanted Cairo calendar day explicitly, and format results in Africa/Cairo.
 const coord=new adhan.Coordinates(p.lat,p.lng),params=adhan.CalculationMethod.Egyptian();
 const calc=offset=>new adhan.PrayerTimes(coord,new Date(year,month-1,day+offset,12),params);
 const today=calc(0),rows=names.map(id=>({id,time:today[id]}));
 if(rows.some((r,i)=>!Number.isFinite(+r.time)||(i>0&&r.time<=rows[i-1].time)))return null;
 let next=rows.find(r=>r.time>now),tomorrow=false;
 if(!next){next={id:'fajr',time:calc(1).fajr};tomorrow=true;}
 if(!Number.isFinite(+next.time)||next.time<=now)return null;
 return {rows,next,tomorrow,minutes:Math.max(1,Math.ceil((next.time-now)/60000))};
}
// Consume an actual foreground crossing only. Opening/resuming the card just arms the next tick.
function createReminderTracker(claim=()=>true){
 let last=null;
 return {
  reset(){last=null},
  tick({place,now,rows,eligible}){
   const before=last;
   last=eligible&&place&&Number.isFinite(now)&&Array.isArray(rows)?{place,now}:null;
   if(!last||!before||before.place!==place||now<=before.now||now-before.now>75000)return null;
   const due=rows.find(row=>names.includes(row?.id)&&+row.time>before.now&&+row.time<=now&&now-+row.time<=15000);
   if(!due)return null;
   const {year,month,day}=egyptDay(new Date(+due.time));
   return claim(year+'-'+month+'-'+day+':'+due.id)?due.id:null;
  }
 };
}
function createReminderClaims(){
 const seen=new Set();
 return key=>{
  if(seen.has(key))return false;
  if(seen.size>=10)seen.delete(seen.values().next().value);
  seen.add(key);return true;
 };
}
if(typeof module==='object'&&module.exports)module.exports={normalize,egyptDay,snapshot,createReminderTracker,createReminderClaims};
const doc=root.document;
if(!doc)return;
// Read-only calculation from saved place, without arming a second prayer reminder.
root.TablohStandbyPrayer=Object.freeze({read(now=Date.now()){try{const place=normalize(JSON.parse(root.localStorage.getItem(key)));const data=snapshot(root.adhan,place,new Date(now));return data?{id:data.next.id,time:+data.next.time,minutes:data.minutes,tomorrow:data.tomorrow}:null}catch{return null}}});
const registry=root.TablohAutoHomeCards ||= {},claimReminder=createReminderClaims();
let reminderEnabled=false,lastMovingAt=-Infinity;
root.addEventListener('tabloh-speed',event=>{
 const kmh=event.detail?.kmh;
 if(Number.isFinite(kmh)&&kmh>=0)lastMovingAt=kmh>2?Date.now():-Infinity;
});
registry.prayer=(card,{locationOnly=false}={})=>{
 const en=doc.documentElement.lang==='en',say=(ar,eng)=>en?eng:ar;
 const lang=en?'en-GB':'ar-EG',format=new Intl.DateTimeFormat(lang,{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),num=new Intl.NumberFormat(lang);
 const el=(tag,cls,txt='')=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(txt)node.textContent=txt;return node;};
 const label=id=>({fajr:say('الفجر','Fajr'),dhuhr:say('الظهر','Dhuhr'),asr:say('العصر','Asr'),maghrib:say('المغرب','Maghrib'),isha:say('العشاء','Isha')})[id];
 const btn=(text,cls)=>{const b=el('button',cls,text);b.type='button';return b;};
 let p=null,disposed=false,timer=0,attempt=0;
 const reminder=createReminderTracker(claimReminder);
 try{p=normalize(JSON.parse(root.localStorage.getItem(key)))}catch{}
 const wrap=el('section','autohome-prayer-card'),head=el('header','prayer-head');
 const heading=el('strong','prayer-title',say('مواقيت الصلاة','Prayer times'));
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','prayer-emblem');
 const shape=doc.createElementNS(svg.namespaceURI,'path');
 shape.setAttribute('d','M3 21h18M5 21v-6c0-3 3-5 7-8 4 3 7 5 7 8v6M9 21v-4a3 3 0 0 1 6 0v4M12 7V5m1-3a2 2 0 0 0 2 3 2.7 2.7 0 1 1-2-3Z');
 shape.setAttribute('fill','none');shape.setAttribute('stroke','currentColor');shape.setAttribute('stroke-width','1.4');shape.setAttribute('stroke-linecap','round');shape.setAttribute('stroke-linejoin','round');svg.append(shape);heading.prepend(svg);
 const settings=btn('⌖','prayer-choose');settings.setAttribute('aria-label',say('اختيار مكان مواقيت الصلاة','Choose prayer-times location'));settings.title=settings.getAttribute('aria-label');
 head.append(heading,settings);
 const rows=el('ul','prayer-times'),count=el('p','prayer-count'),source=el('a','prayer-source');
 source.href='https://www.esa.gov.eg/monthlymwaket.aspx';source.target='_blank';source.rel='noopener noreferrer';
 source.title=say('حساب محلي بالطريقة المصرية، وليس الجدول الرسمي. افتح جدول الهيئة المصرية العامة للمساحة.','Offline calculation using the Egyptian method, not the official table. Open the Egyptian General Authority for Survey’s timetable.');
 const empty=el('p','prayer-empty');
 const detail=btn('', 'prayer-summary'), nextName=el('strong',''),nextTime=el('time','');
 detail.append(nextName,nextTime);nextTime.dir='ltr';
 detail.setAttribute('aria-haspopup','dialog');
 const full=el('dialog','autohome-prayer-settings prayer-full'),fullTitle=el('h2','',heading.textContent),fullClose=btn(say('إغلاق','Close'));
 const fullContent=el('div','prayer-full-content');
 full.setAttribute('aria-label',fullTitle.textContent);full.append(fullTitle,fullContent,fullClose);
 detail.onclick=()=>{
  if(doc.body.dataset.drivingSafety==='active'||doc.querySelector('dialog[open]')||!rows.childElementCount)return;
  updateFull();if(!full.isConnected)doc.body.append(full);full.showModal();
 };
 fullClose.onclick=()=>full.close();
 function updateFull(){fullContent.replaceChildren(rows.cloneNode(true),count.cloneNode(true),source.cloneNode(true));}

 const panel=el('dialog','autohome-prayer-settings');
 panel.setAttribute('aria-label',settings.getAttribute('aria-label'));
 const legend=el('h2','',settings.getAttribute('aria-label'));
 const close=btn(say('إغلاق','Close'));
 const field=el('label','',say('المحافظة والمدينة','Governorate and city')),select=el('select');
 const hint=el('p','',say('الموقع المحفوظ يبقى على الجهاز. المواقيت محسوبة بتوقيت مصر وليست الجدول الرسمي.','The saved location stays on this device. Times are calculated in Egypt time, not official timetable values.'));
 const message=el('p','prayer-message');message.setAttribute('role','status');
 const placeholder=el('option','',say('اختر مدينة','Choose a city'));placeholder.value='';placeholder.disabled=true;select.append(placeholder);
 const groups=new Map();
 for(const c of cities){
  const name=governorates[c[0]]?.[en?1:0]||'';
  if(!groups.has(name))groups.set(name,[]);
  groups.get(name).push(c);
 }
 for(const [name,list] of [...groups].sort(([x],[y])=>x.localeCompare(y,en?'en':'ar'))){
  const group=el('optgroup');group.label=name;
  for(const c of list){const opt=el('option','',en?c[2]:c[1]);opt.value=c[0];group.append(opt);}
  select.append(group);
 }
 field.append(select);
 const locate=btn(say('استخدم موقعي الآن','Use my location now'));
 const reminderToggle=el('input');reminderToggle.type='checkbox';
 const reminderLabel=el('label','');reminderLabel.append(reminderToggle,el('span','',say(
  ' تذكير عند دخول وقت الصلاة: نغمة قصيرة أو ملف الأذان المختار في مركز الوسائط. أثناء ظهور البطاقة وإنت واقف، للجلسة دي بس.',
  ' Prayer-time reminder: short chime or selected adhan in Media Center. Only while this card is visible and parked, for this session.')));
 function safeForReminder(now){
  return !doc.hidden&&doc.body?.dataset.drivingSafety!=='active'&&now-lastMovingAt>15000;
 }
 reminderToggle.onchange=()=>{
  if(!safeForReminder(Date.now())){reminderToggle.checked=reminderEnabled;return;}
  reminderEnabled=reminderToggle.checked;
  reminder.reset();
  if(!reminderEnabled)root.TablohMediaStreams?.cancelPrayerReminder?.();
  draw();
 };
 panel.append(legend,field,locate,hint,message);
 if(!locationOnly)panel.append(reminderLabel);
 panel.append(close);
 close.onclick=()=>panel.close();
 settings.onclick=()=>{
  if(doc.body.dataset.drivingSafety==='active'||panel.open)return;
  select.value=p?.kind==='city'?p.id:'';
  reminderToggle.checked=reminderEnabled;
  message.textContent='';if(!panel.isConnected)doc.body.append(panel);panel.showModal();
 };
 panel.addEventListener('close',()=>{attempt++;locate.disabled=false;});
 function displayPlace(){
  if(p.kind==='gps')return say('آخر موقع محفوظ','Last saved location');
  const c=cities.find(c=>c[0]===p.id);return c?.[en?2:1]||'';
 }
 function set(next){
  attempt++;locate.disabled=false;p=next;reminder.reset();
  try{root.localStorage.setItem(key,JSON.stringify(next))}catch{}
  draw();if(panel.open)panel.close();settings.focus({preventScroll:true});
 }
 select.onchange=()=>{const next=normalize({kind:'city',id:select.value});if(next)set(next);};
 locate.onclick=async()=>{
  if(doc.body.dataset.drivingSafety==='active'||locate.disabled)return;
  locate.disabled=true;const request=++attempt;
  message.textContent=say('جارٍ تحديد الموقع…','Getting location…');
  try{
   const opts={enableHighAccuracy:true,maximumAge:0,timeout:12000};
   const api=root.TablohDriveNative?.plugin?.('Geolocation')||root.Capacitor?.Plugins?.Geolocation;
   const pos=api?.getCurrentPosition?await api.getCurrentPosition(opts):await new Promise((resolve,reject)=>{
    if(!root.navigator?.geolocation){reject(Error('unsupported'));return;}
    root.navigator.geolocation.getCurrentPosition(resolve,reject,opts);
   });
   if(disposed||request!==attempt||!panel.open)return;
   const {latitude:lat,longitude:lng,accuracy}=pos.coords||{},next=normalize({kind:'gps',lat,lng});
   if(!next||!Number.isFinite(accuracy)||accuracy>10000||!Number.isFinite(pos.timestamp)||Math.abs(Date.now()-pos.timestamp)>15000){
    message.textContent=say('الموقع غير مناسب للطريقة المصرية أو غير دقيق. اختار مدينة مصرية.','The location is outside this Egypt preset or too imprecise. Choose an Egyptian city.');return;
   }
   set(next);
  }catch{if(!disposed&&request===attempt)message.textContent=say('تعذّر تحديد الموقع. تقدر تختار المدينة يدويًا.','Could not get your location. You can choose a city instead.');}
  finally{if(!disposed&&request===attempt)locate.disabled=false;}
 };
 function draw(){
  root.clearTimeout(timer);if(disposed)return;
  rows.replaceChildren();
  let data=null;
  const now=Date.now();
  try{data=snapshot(root.adhan,p,new Date(now))}catch{}
  let savedPlace=p;
  try{savedPlace=normalize(JSON.parse(root.localStorage.getItem(key)))}catch{}
  const place=p&&JSON.stringify(p);
  const due=reminder.tick({place,now,rows:data?.rows,eligible:
   reminderEnabled&&!locationOnly&&place===JSON.stringify(savedPlace)&&safeForReminder(now)&&
   wrap.isConnected&&wrap.getClientRects().length>0});
  if(due)root.TablohMediaStreams?.prayerReminder?.();
  empty.hidden=!!data;rows.hidden=!data;detail.hidden=!data;count.hidden=!data;source.hidden=!data;
  if(!data){empty.textContent=p?say('المواقيت غير متاحة الآن.','Prayer times are unavailable now.'):say('اختار المدينة لعرض المواقيت.','Choose a city to show times.');}
  else {
   for(const r of data.rows){
    const line=el('li','prayer-time'),time=el('time','',format.format(r.time));time.dateTime=r.time.toISOString();time.dir='ltr';
    line.append(el('span','',label(r.id)),time);if(!data.tomorrow&&r.id===data.next.id)line.classList.add('prayer-next');rows.append(line);
   }
   const upcoming=label(data.next.id);
   nextName.textContent=upcoming;
   nextTime.dateTime=data.next.time.toISOString();nextTime.textContent=format.format(data.next.time);
   detail.setAttribute('aria-label',say('كل مواقيت الصلاة، القادمة: '+upcoming,'All prayer times, next: '+upcoming));
   const m=data.minutes,amount=m>=60?(say(num.format(Math.floor(m/60))+' س',num.format(Math.floor(m/60))+'h')+(m%60?' '+say(num.format(m%60)+' د',num.format(m%60)+'m'):'')):say(num.format(m)+' د',num.format(m)+'m');
   count.textContent=say('متبقي '+amount+' على '+label(data.next.id)+(data.tomorrow?' غدًا':''),amount+' to '+label(data.next.id)+(data.tomorrow?' tomorrow':''));
   source.textContent=say('محسوبة • ','Calculated · ')+displayPlace();
  }
  if(full.open)updateFull();
  if(p&&!doc.hidden){
   const tickAt=Date.now();
   const minuteTick=60000-tickAt%60000+50;
   const untilPrayer=data?.next?+data.next.time-tickAt:0;
   // Reuse the card's timer and never miss a due second between regular minute draws.
   const delay=reminderEnabled&&!locationOnly&&untilPrayer>0?Math.min(minuteTick,untilPrayer+50):minuteTick;
   timer=root.setTimeout(draw,delay);
  }
 }
 wrap.append(head,rows,detail,empty,count,source);card.append(wrap);draw();
 const visibility=()=>{reminder.reset();root.clearTimeout(timer);if(!doc.hidden)draw();};
 doc.addEventListener('visibilitychange',visibility);
 return ()=>{disposed=true;attempt++;root.clearTimeout(timer);doc.removeEventListener('visibilitychange',visibility);if(panel.open)panel.close();panel.remove();if(full.open)full.close();full.remove();wrap.remove();};
};
root.TablohPrayerLocation = {
 open() {
  if(doc.body.dataset.drivingSafety==='active'||doc.querySelector('dialog[open]'))return false;
  const attached=doc.querySelector('.autohome-prayer-card:not([data-road-owner]) .prayer-choose');
  if(attached){attached.click();return !!doc.querySelector('.autohome-prayer-settings[open]');}
  // Reuse the actual location editor when Prayer is not one of the active cards.
  const host=doc.createElement('div');host.hidden=true;
  const dispose=registry.prayer(host,{locationOnly:true});
  host.querySelector('.prayer-choose')?.click();
  const panel=doc.querySelector('.autohome-prayer-settings[open]');
  if(!panel){dispose();return false;}
  panel.addEventListener('close',dispose,{once:true});
  return true;
 }
};
})(globalThis);
