/* Optional AutoHome forecast. Open-Meteo public endpoint: NON-COMMERCIAL only.
 * https://open-meteo.com/en/docs · https://open-meteo.com/en/terms
 * No API key, reverse geocoder, official alert feed, or automatic GPS prompts. */
(function(root){'use strict';
 const PREF='3al-tabloh:autohome:weather:location:v1',CACHE='3al-tabloh:autohome:weather:cache:v1';
 const FRESH=30*60e3,EXPIRE=3*60*60e3,RETRY=5*60e3;
 const cities={
  cairo:['القاهرة','Cairo',30.04,31.24],alexandria:['الإسكندرية','Alexandria',31.20,29.92],
  giza:['الجيزة','Giza',30.01,31.21],mansoura:['المنصورة','Mansoura',31.04,31.38],
  tanta:['طنطا','Tanta',30.79,31.00],zagazig:['الزقازيق','Zagazig',30.59,31.50],
  portSaid:['بورسعيد','Port Said',31.27,32.30],ismailia:['الإسماعيلية','Ismailia',30.60,32.27],
  suez:['السويس','Suez',29.97,32.55],faiyum:['الفيوم','Faiyum',29.31,30.84],
  minya:['المنيا','Minya',28.09,30.76],asyut:['أسيوط','Asyut',27.18,31.18],
  sohag:['سوهاج','Sohag',26.56,31.69],qena:['قنا','Qena',26.16,32.72],
  luxor:['الأقصر','Luxor',25.69,32.64],aswan:['أسوان','Aswan',24.09,32.90],
  hurghada:['الغردقة','Hurghada',27.26,33.81],sharm:['شرم الشيخ','Sharm El-Sheikh',27.92,34.33],
  matrouh:['مرسى مطروح','Marsa Matrouh',31.35,27.24]
 };
 const valid=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
 const time=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
 function location(value){
  const key=value?.city;
  if(typeof key==='string'&&Object.hasOwn(cities,key))return {key,lat:cities[key][2],lon:cities[key][3]};
  if(value?.mode==='gps'&&valid(value.lat,-90,90)&&valid(value.lon,-180,180)){
   const lat=Number(value.lat.toFixed(2)),lon=Number(value.lon.toFixed(2));
   return {key:'gps:'+lat+','+lon,lat,lon};
  }
  return null;
 }
 function urlFor(loc){
  const dst=new URL('https://api.open-meteo.com/v1/forecast');
  dst.search=new URLSearchParams({latitude:String(loc.lat),longitude:String(loc.lon),timezone:'auto',forecast_days:'1',
   current:'temperature_2m,weather_code,is_day',daily:'temperature_2m_max,temperature_2m_min',temperature_unit:'celsius'});
  return dst.href;
 }
 function zonedNow(now,zone){
  const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'iso8601',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const p=Object.fromEntries(fmt.formatToParts(now).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;
 }
 function condition(code,isDay){
  if(code===0)return isDay?['صافي','Clear','☀']:['صافي','Clear','☾'];
  if(code===1||code===2)return ['غائم جزئيًا','Partly cloudy','⛅'];
  if(code===3)return ['غائم','Cloudy','☁'];
  if(code===45||code===48)return ['ضباب','Fog','≋'];
  if([51,53,55,56,57].includes(code))return ['رذاذ','Drizzle','☂'];
  if([61,63,65,66,67,80,81,82].includes(code))return ['مطر','Rain','☂'];
  if([71,73,75,77,85,86].includes(code))return ['ثلج','Snow','❄'];
  if([95,96,99].includes(code))return ['عواصف رعدية','Thunderstorms','ϟ'];
  return null;
 }
 function usability(item,loc,now){
  if(!item||!loc||item.key!==loc.key||typeof item.zone!=='string'||item.zone.length>80||
    !valid(item.fetchedAt,0,now+60e3)||!time.test(item.modelTime)||item.modelTime.slice(0,10)!==item.day||
    !valid(item.temp,-100,70)||!valid(item.max,-100,70)||!valid(item.min,-100,70)||
    item.max<item.min||!condition(item.code,item.isDay))return 'none';
  try{
   const current=zonedNow(now,item.zone);
   if(current.slice(0,10)!==item.day||now-item.fetchedAt>=EXPIRE)return 'expired';
   const age=Date.parse(current+'Z')-Date.parse(item.modelTime+'Z');
   if(!Number.isFinite(age)||age>=EXPIRE||age< -30*60e3)return 'expired';
   return age>=FRESH||now-item.fetchedAt>=FRESH?'stale':'fresh';
  }catch{return 'none'}
 }
 function reading(value,now,loc){
  const c=value?.current,d=value?.daily;if(typeof c?.time!=='string'||![0,1].includes(c.is_day))return null;
  const day=c.time.slice(0,10),i=Array.isArray(d?.time)?d.time.indexOf(day):-1;
  if(i<0)return null;
  const x={key:loc.key,zone:value.timezone,day,modelTime:c.time,fetchedAt:now,
   temp:c.temperature_2m,max:d.temperature_2m_max?.[i],min:d.temperature_2m_min?.[i],code:c.weather_code,isDay:c.is_day===1};
  const state=usability(x,loc,now);
  return state==='fresh'||state==='stale'?x:null;
 }
 if(typeof module==='object'&&module.exports)module.exports={location,urlFor,zonedNow,condition,reading,usability};
 if(!root.document)return;
 const read=(key)=>{try{return JSON.parse(root.localStorage.getItem(key))}catch{return null}};
 const write=(key,value)=>{try{root.localStorage.setItem(key,JSON.stringify(value))}catch{}};
 // Read-only consumer: never fetch, prompt for location or expose coordinates.
 root.TablohStandbyWeather=Object.freeze({read(now=Date.now()){const loc=location(read(PREF)),item=read(CACHE),state=usability(item,loc,now);if(!['fresh','stale'].includes(state))return null;const label=Object.hasOwn(cities,loc.key)?cities[loc.key].slice(0,2):['الموقع المحفوظ','Saved location'];return {state,label,temp:item.temp,condition:condition(item.code,item.isDay).slice(0,2),fetchedAt:item.fetchedAt}}});
 function register(card,{passive=false}={}){
  const doc=root.document,ar=doc.documentElement.lang==='ar';
  const say=(a,b)=>ar?a:b,num=new Intl.NumberFormat(ar?'ar-EG':'en',{maximumFractionDigits:0});
  const make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
  const btn=(cls,label,text=label)=>{const b=make('button',cls,text);b.type='button';b.setAttribute('aria-label',label);b.title=label;return b};
  let pref=read(PREF),loc=location(pref),snapshot=read(CACHE),lastAttempt=0,active=null,issue='',removed=false;
  card.classList.add('ah-weather');
  const header=make('div','ah-weather-header'),title=make('strong','ah-weather-title',say('طقس اليوم','Today’s weather'));
  const settings=btn('ah-weather-settings',say('اختيار موقع الطقس','Choose weather location'),'⚙');header.append(title,settings);
  const middle=make('div','ah-weather-main'),info=make('div','ah-weather-info');
  const city=make('strong','ah-weather-city'),sky=make('span','ah-weather-sky');info.append(city,sky);
  const icon=make('span','ah-weather-icon');icon.setAttribute('aria-hidden','true');
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 72 56');
  const makeShape=(d,cls)=>{
   const shape=doc.createElementNS(svg.namespaceURI,'path');shape.setAttribute('d',d);shape.setAttribute('class',cls);svg.append(shape);
  };
  makeShape('M50 12v-7m0 33v-7m15-9h6m-43 0h6m25-9 4-4m-26 4-4-4m26 23 4 4m-26-4-4 4 M61 22a11 11 0 1 1-22 0 11 11 0 0 1 22 0Z','weather-sun');
  makeShape('M54 7c-1 13 5 20 15 22a16 16 0 1 1-15-22Z','weather-moon');
  makeShape('M15 46C2 46 1 27 13 25c4-14 24-16 31-3 13-2 19 7 16 14-1 6-6 10-14 10Z','weather-cloud');
  makeShape('M16 49l-2 5m14-5-2 5m14-5-2 5m14-5-2 5','weather-rain');
  makeShape('M26 41 18 51h8l-3 5 12-11h-8l3-5Z','weather-storm');
  makeShape('M19 49v6m-3-3h6m12-3v6m-3-3h6m12-3v6m-3-3h6','weather-snow');
  makeShape('M15 40h44m-54 7h47m-28 7h34','weather-fog');
  icon.append(svg);
  const measure=make('div','ah-weather-measure'),temp=make('strong','ah-weather-now'),bounds=make('span','ah-weather-bounds');temp.dir='ltr';
  measure.append(temp,bounds);middle.append(info,icon,measure);
  const empty=make('div','ah-weather-empty');empty.setAttribute('role','status');
  const footer=make('div','ah-weather-footer'),stamp=make('span','ah-weather-stamp'),credit=make('a','ah-weather-credit','Open-Meteo');
  credit.href='https://open-meteo.com/';credit.target='_blank';credit.rel='noopener noreferrer';
  footer.append(stamp,credit);card.append(header,middle,empty,footer);
  const dialog=make('dialog','ah-weather-dialog'),heading=make('h2','',say('موقع الطقس','Weather location'));
  const disclaimer=make('p','',say('توقعات تقديرية من Open‑Meteo. الخدمة العامة للاستخدام غير التجاري فقط. عند اختيار موقعي، هنشارك إحداثيات تقريبية مع مزوّد الطقس.','Forecast estimates from Open-Meteo. Its public API is non-commercial only. Using my location shares rounded coordinates with the weather provider.'));
  const label=make('label','',say('اختار مدينة','Choose a city')),select=make('select');
  const none=make('option','',say('اختار من القائمة','Select from the list'));none.value='';select.append(none);
  for(const [id,row] of Object.entries(cities)){const option=make('option','',row[ar?0:1]);option.value=id;select.append(option);}
  const actions=make('div','ah-weather-actions'),save=btn('',say('استخدم المدينة','Use city'));
  const gps=btn('',say('استخدم موقعي','Use my location')),close=btn('',say('إغلاق','Close'));
  const note=make('p','');note.setAttribute('role','status');
  label.append(select);actions.append(save,gps,close);dialog.append(heading,disclaimer,label,actions,note);
  dialog.setAttribute('aria-label',heading.textContent);doc.body.append(dialog);
  const labelFor=p=>p&&Object.hasOwn(cities,p.key)?cities[p.key][ar?0:1]:say('آخر موقع محفوظ','Last saved location');
  const deg=n=>num.format(n)+'°';
  function draw(){
   if(removed)return;
   const state=usability(snapshot,loc,Date.now()),available=state==='fresh'||state==='stale';
   middle.hidden=!available;empty.hidden=available;footer.hidden=!loc;
   if(!available)empty.textContent=!loc?say('اختار مدينة لعرض الطقس','Choose a city to see weather'):
    labelFor(loc)+' · '+(state==='expired'?say('البيانات منتهية','Weather data expired'):
     active?say('جاري تحديث الطقس…','Updating weather…'):issue||say('التوقع مش متاح دلوقتي','Forecast unavailable'));
   else{
    const [a,b]=condition(snapshot.code,snapshot.isDay),code=snapshot.code;
    icon.dataset.kind=code===0?(snapshot.isDay?'clear-day':'clear-night'):code<3?(snapshot.isDay?'partly-day':'partly-night'):code===3?'cloud':code<50?'fog':code>=95?'storm':[71,73,75,77,85,86].includes(code)?'snow':'rain';
    city.textContent=labelFor(loc);sky.textContent=say(a,b);temp.textContent=deg(snapshot.temp);
    bounds.textContent=say('العظمى ','H ')+'\u2066'+deg(snapshot.max)+'\u2069'+say(' · الصغرى ',' · L ')+'\u2066'+deg(snapshot.min)+'\u2069';
   }
   let updated='';
   if(state==='stale'||state==='expired'||(available&&root.navigator?.onLine===false))try{
    updated=new Intl.DateTimeFormat(ar?'ar-EG':'en-GB',{timeZone:snapshot.zone,dateStyle:'short',timeStyle:'short'}).format(snapshot.fetchedAt);
   }catch{}
   stamp.textContent=updated?say('آخر تحديث: ','Updated: ')+updated:available?say('تقدير جوي','Model estimate'):'';
  }
  function refresh(force=false){
   if((passive&&!force)||removed||active||!loc||doc.hidden||root.navigator?.onLine===false)return draw();
   const now=Date.now();
   if(!force&&((lastAttempt&&now-lastAttempt<RETRY)||(snapshot?.key===loc.key&&now-snapshot.fetchedAt<FRESH&&usability(snapshot,loc,now)==='fresh')))return draw();
   const requestLoc=loc,controller=new AbortController();active=controller;lastAttempt=now;issue='';
   const timeout=root.setTimeout(()=>controller.abort(),10000);draw();
   void (async()=>{
    try{
     const response=await root.fetch(urlFor(requestLoc),{signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
     if(!response.ok)throw Error('forecast');
     const fresh=reading(await response.json(),Date.now(),requestLoc);
     if(!fresh)throw Error('forecast');
     if(removed||active!==controller||loc?.key!==requestLoc.key)return;
     snapshot=fresh;write(CACHE,fresh);
    }catch{
     if(active===controller)issue=say('تعذّر تحديث التوقع','Could not update the forecast');
    }finally{
     root.clearTimeout(timeout);if(active===controller){active=null;draw();}
    }
   })();
  }
  function choose(next){
   if(removed)return;const nextLoc=location(next);if(!nextLoc)return;
   const old=active;active=null;old?.abort();pref=next;loc=nextLoc;lastAttempt=0;issue='';write(PREF,next);
   dialog.close();refresh(true);
  }
  const canEdit=()=>!removed&&doc.body?.dataset?.drivingSafety!=='active';
  settings.onclick=()=>{if(!canEdit()||dialog.open)return;select.value=pref?.city||'';note.textContent='';dialog.showModal()};
  close.onclick=()=>dialog.close();
  save.onclick=()=>{if(!canEdit())return;if(!select.value){note.textContent=say('اختار مدينة الأول.','Choose a city first.');return}choose({city:select.value})};
  gps.onclick=()=>{
   if(!canEdit())return;
   if(typeof root.navigator?.geolocation?.getCurrentPosition!=='function'){note.textContent=say('الموقع مش متاح؛ اختار مدينة.','Location is unavailable; choose a city.');return}
   note.textContent=say('جاري تحديد الموقع…','Finding your location…');gps.disabled=true;
   root.navigator.geolocation.getCurrentPosition(p=>{
    gps.disabled=false;if(removed||!dialog.open||!canEdit())return;
    const {latitude:lat,longitude:lon}=p.coords;
    if(!valid(lat,-90,90)||!valid(lon,-180,180)){note.textContent=say('الموقع غير صالح؛ اختار مدينة.','Invalid location; choose a city.');return}
    choose({mode:'gps',lat:Number(lat.toFixed(2)),lon:Number(lon.toFixed(2))});
   },()=>{gps.disabled=false;if(!removed)note.textContent=say('ماقدرناش نحدد الموقع؛ اختار مدينة.','Could not get your location; choose a city.')},{enableHighAccuracy:false,timeout:10000,maximumAge:0});
  };
  const wake=()=>refresh();
  root.addEventListener('online',wake);root.addEventListener('offline',draw);doc.addEventListener('visibilitychange',wake);
  const clock=root.setInterval(wake,60000);draw();refresh();
  return ()=>{
   removed=true;active?.abort();root.clearInterval(clock);
   root.removeEventListener('online',wake);root.removeEventListener('offline',draw);doc.removeEventListener('visibilitychange',wake);
   dialog.remove();card.classList.remove('ah-weather');
  };
 }
 (root.TablohAutoHomeCards ||= {}).weather=register;
})(globalThis);
