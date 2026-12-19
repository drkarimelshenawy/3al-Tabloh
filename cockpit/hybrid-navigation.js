(function(root){'use strict';
 const FIX_AGE_MS=15000,LOCATION_WAIT_MS=12000;
 const TRIP_SESSION_KEY='3al-tabloh:active-route:v1',AUTO_TRIP_KEY='3al-tabloh:offline-auto-wifi:v1';
 const TRIP_AGE_MS=2*60*60*1000,TRIP_MAX_BYTES=1000000;
 const ONLINE_MAP_CONSENT='3al-tabloh:online-map-consent:v2';
 const SAVED_KEY='3al-tabloh:nav-places:v1';
 const validPoint=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Math.abs(p[0])<=180&&Number.isFinite(p[1])&&Math.abs(p[1])<=85.05112878;
 function parsePlaces(value){
  let saved;try{saved=JSON.parse(value||'{}')}catch{return {}}
  return Object.fromEntries(['home','work'].filter(k=>validPoint(saved?.[k])).map(k=>[k,saved[k]]));
 }
 function zoomForSpeed(kmh,current=16){
  if(!Number.isFinite(kmh)||kmh<0||kmh>360)return current;
  if(current===17)return kmh>=82?15:kmh>=40?16:17;
  if(current===15)return kmh<=30?17:kmh<=69?16:15;
  return kmh>=82?15:kmh<=30?17:16;
 }
 function turnZoom(step,meters,kmh){
  if(!step?.maneuver||!Number.isFinite(meters)||meters<0)return null;
  const {type,modifier}=step.maneuver;
  if(['depart','arrive','notification','continue'].includes(type)&&(!modifier||modifier==='straight'))return null;
  const wide=/roundabout|rotary/.test(type)||['uturn','sharp left','sharp right'].includes(modifier);
  if(!wide&&!['left','right','slight left','slight right'].includes(modifier)&&!['turn','fork','merge','off ramp','on ramp','end of road'].includes(type))return null;
  const speed=Number.isFinite(kmh)?Math.max(0,kmh):25;
  const lookahead=(wide?120:75)+Math.min(150,speed/3.6*(wide?6:4));
  return meters<=lookahead?(wide?15:16):null;
 }
 const FAV_KEY='3al-tabloh:nav-favorites:v1', MAX_FAVORITES=16;
 const RECENTS_KEY='3al-tabloh:nav-recents:v1', MAX_RECENTS=8, RECENTS_AGE=30*86400000;
 const categories={fuel:['fuel','بنزينة','Fuel station'],hospital:['hospital','مستشفى','Hospital'],pharmacy:['pharmacy','صيدلية','Pharmacy'],police:['police','قسم شرطة','Police station'],mosque:['place_of_worship','مسجد','Mosque']};
 const cleanName=(v,max=64)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,max):'';
 function parseFavorites(value){
  if(typeof value!=='string'||value.length>20000)return [];
  let rows;try{rows=JSON.parse(value)}catch{return []}
  if(!Array.isArray(rows))return [];
  const unique=new Map();
  for(const row of rows){const name=cleanName(row?.name);if(name&&validPoint(row.point)&&!unique.has(name.toLowerCase()))unique.set(name.toLowerCase(),{name,point:row.point});if(unique.size===MAX_FAVORITES)break}
  return [...unique.values()];
 }
 function parseRecents(value,now=Date.now()){
  if(typeof value!=='string'||value.length>12000)return [];
  let rows;try{rows=JSON.parse(value)}catch{return []}
  if(!Array.isArray(rows))return [];
  const unique=new Map();
  for(const row of rows){
   const name=cleanName(row?.name,100);
   if(!name||!validPoint(row.point)||!Number.isFinite(row.at)||row.at>now||now-row.at>RECENTS_AGE)continue;
   const key=row.point.map(value=>value.toFixed(5)).join(',');
   if(!unique.has(key))unique.set(key,{name,point:row.point,at:row.at});
   if(unique.size===MAX_RECENTS)break;
  }
  return [...unique.values()];
 }
 function parseCoordinateQuery(value){
  const q=String(value??'').trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)%16)).replaceAll('،',',').replaceAll('٫','.');
  const match=q.match(/^([-+−]?\d+(?:\.\d+)?)\s*[,;؛]\s*([-+−]?\d+(?:\.\d+)?)$/);
  if(!match)return undefined;
  const latitude=Number(match[1].replace('−','-')),longitude=Number(match[2].replace('−','-'));
  return validPoint([longitude,latitude])?[longitude,latitude]:null;
 }
 const PHOTON_CANDIDATES=24,PHOTON_VISIBLE=16,PHOTON_CACHE_MS=5*60*1000;
 function photonQuery(value){
  return String(value??'').normalize('NFKC')
   .replace(/[\u0640\u064b-\u065f\u0670]/gu,'')
   .replace(/[أإآٱ]/gu,'ا').replace(/ى/gu,'ي')
   .replace(/[٠-٩۰-۹]/gu,d=>String(d.charCodeAt(0)%16)).replace(/\s+/gu,' ').trim();
 }
 function searchWords(value){
  return photonQuery(value).toLowerCase().replace(/[ؤئ]/gu,c=>c==='ؤ'?'و':'ي').replace(/ة/gu,'ه').match(/[\p{L}\p{N}]+/gu)||[];
 }
 function correctKnownSearchTypos(value){
  return String(value??'').replace(/(^|[^\p{L}\p{N}])دمنهوء(?=$|[^\p{L}\p{N}])/gu,'$1دمنهور');
 }
 const searchAliases={شيل:'شل',shell:'شل',محطه:'محطة',مدينه:'مدينة',بنزينه:'محطة'};
 const dotFamilies=['بتثني','جحخ','دذ','رز','سش','صض','طظ','عغ','فق','هة','سثص'];
 const searchAlias=word=>Object.hasOwn(searchAliases,word)?searchAliases[word]:word;
 const tight=words=>words.join('');
 function oneSearchEdit(a,b){
  if(a===b||Math.min(a.length,b.length)<3||Math.max(a.length,b.length)<4||Math.abs(a.length-b.length)>1||!/^[\p{Script=Arabic}]+$/u.test(a+b))return false;
  let i=0;while(i<Math.min(a.length,b.length)&&a[i]===b[i])i++;
  if(a.length===b.length){
   if(a.slice(i+1)===b.slice(i+1))return dotFamilies.some(group=>group.includes(a[i])&&group.includes(b[i]))||a.length>=5;
   return i+1<a.length&&a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
  }
  return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);
 }
 function photonQueryVariants(value){
  const literal=String(value??'').trim(),q=correctKnownSearchTypos(literal),fold=photonQuery(q);
  const words=searchWords(q),canonical=words.map(searchAlias).join(' ');
  const punctuated=fold.replace(/(\p{L})[.·]+(?=\p{L})/gu,'$1');
  const spaced=fold.replace(/(\p{L})[\p{P}]+(?=\p{L})/gu,'$1 ');
  const split=canonical.replace(/(^| )(ابو|عبد|بني|شارع|محطه)([\p{Script=Arabic}]{2,})(?= |$)/gu,'$1$2 $3').split(' ').map(searchAlias).join(' ');
  const normalized=fold.replace(/[ؤئ]/gu,c=>c==='ؤ'?'و':'ي').replace(/ة/gu,'ه');
  const hasAlias=words.some(word=>searchWords(searchAlias(word))[0]!==word);
  const prefix=words.length===1&&/^[\p{Script=Arabic}]{5,}$/u.test(words[0])?words[0].slice(0,-1):'';
  // Search the literal spelling first. Address digits must survive every fallback.
  return [...new Set([literal,q,hasAlias?canonical:'',punctuated,spaced,split!==canonical?split:'',fold,normalized,prefix].filter(Boolean))].slice(0,5);
 }
 function safeSearchCorrection(query){
  // Never guess an address, change digits, or infer a new destination from a fuzzy provider result.
  const q=String(query??'').trim(),known=correctKnownSearchTypos(q);
  if(/\p{N}/u.test(q))return '';
  if(q==='دمنهوء')return known;
  if(/^محط[ةه]\s+شيل$/u.test(photonQuery(q)))return 'محطة شل';
  return '';
 }
 function photonPlaceKind(p){
  const value=String(p.osm_value??'').toLowerCase(),kind=String(p.type??'').toLowerCase();
  if(p.osm_key==='boundary'||value==='administrative'||['state','county','district','region','province'].includes(kind))return 'admin';
  if(['city','town','village','municipality','hamlet'].includes(value)||['city','town','village','municipality','hamlet'].includes(kind))return 'city';
  return '';
 }
 const countryAliases={EG:'egypt مصر المصريه',SA:'saudi arabia السعوديه المملكه العربيه السعوديه',AE:'uae united arab emirates الامارات',JO:'jordan الاردن',KW:'kuwait الكويت',BH:'bahrain البحرين',QA:'qatar قطر',OM:'oman عمان',MA:'morocco المغرب',TN:'tunisia تونس',DZ:'algeria الجزائر',LY:'libya ليبيا',SD:'sudan السودان',GB:'uk united kingdom بريطانيا',US:'usa united states امريكا',FR:'france فرنسا',DE:'germany المانيا',TR:'turkey turkiye تركيا'};
 function withinEgypt(point){
  return validPoint(point)&&point[0]>=25&&point[0]<=36.9&&point[1]>=22&&point[1]<=31.7;
 }
 function photonSearchUrl(query){
  return 'https://photon.komoot.io/api/?'+new URLSearchParams({q:query,limit:String(PHOTON_CANDIDATES)});
 }
 async function fetchPhotonSearch(root,query,signal,deadline){
  // The exact same query-only endpoint on web and Android. Position is used only for local ranking.
  const url=photonSearchUrl(query),cap=root.Capacitor;
  const native=cap?.getPlatform?.()==='android'&&cap.isPluginAvailable?.('CapacitorHttp')?cap.Plugins?.CapacitorHttp:null;
  if(signal.aborted)throw new DOMException('Search cancelled','AbortError');
  const request=new AbortController();
  let cancel,timer;
  const cutoff=new Promise((_,reject)=>{
   cancel=()=>{reject(new DOMException('Search cancelled','AbortError'));request.abort()};
   signal.addEventListener('abort',cancel,{once:true});
   timer=setTimeout(()=>{reject(new DOMException('Search timed out','TimeoutError'));request.abort()},deadline);
  });
  async function read(){
   if(native&&typeof native.get==='function'){
    const budget=Math.max(100,Math.floor(deadline/2));
    const res=await native.get({url,responseType:'json',connectTimeout:budget,readTimeout:budget,disableRedirects:true});
    if(!Number.isInteger(res?.status)||res.status<200||res.status>=300)throw Error('service-http-'+(res?.status??'invalid'));
    return typeof res.data==='string'?JSON.parse(res.data):res.data;
   }
   const res=await root.fetch(url,{signal:request.signal,credentials:'omit',redirect:'error'});
   if(!res.ok)throw Error('service-http-'+res.status);
   return res.json();
  }
  try {
   return await Promise.race([cutoff,read()]);
  } catch(error){
   if(!signal.aborted&&(/timed? ?out|sockettimeoutexception|etimedout/i.test(String(error?.message??''))||error?.name==='TimeoutError')){
    throw new DOMException('Search timed out','TimeoutError');
   }
   throw error;
  } finally {clearTimeout(timer);signal.removeEventListener('abort',cancel)}
 }
 // Explicit provider tags supply category evidence, not inferred POI identities.
 const poiSearchTerms=Object.freeze({
  'amenity:pharmacy':'صيدلية pharmacy',
  'amenity:hospital':'مستشفى hospital',
  'amenity:clinic':'عيادة clinic',
  'amenity:fuel':'بنزينة محطة وقود fuel petrol gas station',
  'amenity:police':'شرطة police',
  'amenity:bank':'بنك bank',
  'amenity:atm':'صراف atm',
  'amenity:restaurant':'مطعم restaurant',
  'amenity:cafe':'مقهى كافيه cafe',
  'shop:supermarket':'سوبر ماركت supermarket',
  'railway:station':'محطة قطار railway train station'
 });
 function photonCategoryWords(p){
  const tag=String(p.osm_key??'').toLowerCase()+':'+String(p.osm_value??'').toLowerCase();
  return Object.hasOwn(poiSearchTerms,tag)?searchWords(poiSearchTerms[tag]):[];
 }
 // Only names and coordinates already available in the installed road package.
 function localRoadResults(places,query,origin=null,meters=null){
  if(!Array.isArray(places)||places.length>10000||typeof query!=='string'||query.length>160)return [];
  const terms=[...new Set(searchWords(query))],joined=tight(searchWords(correctKnownSearchTypos(query)));
  if(!terms.length)return [];
  const seen=new Set(),rows=[];
  for(const [index,p] of places.entries()){
   if(!validPoint(p?.location))continue;
   const name=cleanName(p.name,160),nameEn=cleanName(p.nameEn,160);
   if(!name)continue;
   const labels=[searchWords(name),searchWords(nameEn)].filter(a=>a.length);
   const words=[...new Set(labels.flat())],set=new Set(words);
   if(terms.some(t=>/^\d+$/u.test(t)&&!set.has(t)))continue;
   const exact=labels.some(a=>a.join(' ')===terms.join(' '));
   const fused=joined.length>=4&&labels.some(a=>tight(a)===joined);
   const all=terms.every(t=>set.has(t));
   const approximate=terms.every(t=>set.has(t)||!/^\d+$/u.test(t)&&words.some(w=>searchAlias(t)===searchAlias(w)||oneSearchEdit(t,w)));
   const last=terms.at(-1);
   const prefix=last.length>=2&&!/\p{N}/u.test(last)&&terms.slice(0,-1).every(t=>set.has(t))&&words.some(w=>w.startsWith(last));
   if(!exact&&!fused&&!all&&!approximate&&!prefix)continue;
   const key=searchWords(name).join(' ')+'|'+searchWords(nameEn).join(' ')+'|'+p.location.join(',');
   if(seen.has(key))continue;seen.add(key);
   const d=validPoint(origin)&&typeof meters==='function'?meters(origin,p.location):null;
   rows.push({name,nameEn,location:p.location.slice(),distance:Number.isFinite(d)&&d>=0?d:null,rank:exact?5:fused?4:all?3:approximate?2:1,index});
  }
  return rows.sort((a,b)=>b.rank-a.rank||(a.distance??Infinity)-(b.distance??Infinity)||a.index-b.index).slice(0,20)
   .map(({name,nameEn,location,distance})=>({name,nameEn,location,distance}));
 }
 function photonResults(data,query,origin,meters){
  const terms=[...new Set(searchWords(query))],knownWords=searchWords(correctKnownSearchTypos(query)),seen=new Set(),rows=[];
  const adminRequested=terms.some(t=>['محافظه','مركز','اقليم','ولايه','governorate','district','province','county','region'].includes(t));
  for(const [index,feature] of (Array.isArray(data?.features)?data.features:[]).slice(0,PHOTON_CANDIDATES).entries()){
   const point=feature?.geometry?.coordinates,p=feature?.properties||{};
   if(feature?.geometry?.type!=='Point'||!validPoint(point))continue;
   const field=k=>cleanName(p[k],100),name=field('name')||field('street'),kind=photonPlaceKind(p),country=field('countrycode').toUpperCase();
   const address=[field('street'),field('housenumber')].filter(Boolean).join(' ');
   const parts=[name,address,field('locality'),field('district'),field('city')||field('county'),field('state'),field('country')];
   const unique=new Map();
   for(const part of parts){const key=searchWords(part).join(' ');if(key&&!unique.has(key))unique.set(key,part)}
   const label=[...unique.values()].join(' · ');
   if(!label)continue;
   const key=kind+':'+searchWords(label).join(' ')+':'+point.map(x=>x.toFixed(5)).join(',');
   if(seen.has(key))continue;
   seen.add(key);
   const title=searchWords(name),text=new Set([...searchWords(label),...searchWords(countryAliases[country]||''),...photonCategoryWords(p)]);
   if(kind==='admin')for(const term of ['محافظه','مركز','اقليم','ولايه','governorate','district','province','county','region'])text.add(term);
   const matched=terms.filter(t=>text.has(t)).length;
   const titleMatch=terms.filter(t=>title.includes(t)).length;
   const titleKey=tight(title),queryKey=tight(knownWords);
   const joined=terms.length&&queryKey.length>=4&&titleKey===queryKey;
   const loose=terms.filter(t=>!text.has(t)&&!/^\d+$/u.test(t)&&
    [...text].some(w=>searchAlias(t)===searchAlias(w)||oneSearchEdit(t,w))).length;
   const wantedNumbers=terms.filter(t=>/^\d+$/u.test(t)),houseNumbers=searchWords(field('housenumber'));
   const hasHouseNumber=houseNumbers.some(t=>/^\d+$/u.test(t));
   const houseMismatch=hasHouseNumber&&wantedNumbers.length>0&&!wantedNumbers.some(t=>houseNumbers.includes(t));
   const numberMismatch=houseMismatch||wantedNumbers.some(t=>!text.has(t));
   const nearMatch=!numberMismatch&&(joined||matched+loose===terms.length&&loose>0);
   const distance=validPoint(origin)?meters(origin,point):null;
   // Promote explicit name/area matches over distance. Keep Photon's order as a signal,
   // especially for Arabic/Latin transliterations absent from the returned label.
   const distanceBonus=Number.isFinite(distance)?Math.max(0,1-Math.log10(1+distance/2000)/3)*.8:0;
   const localCountryBonus=(withinEgypt(origin)||!validPoint(origin))&&country==='EG' ? .35 : 0;
   const kindBonus=kind==='admin'&&adminRequested ? .9 : kind==='city'&&!adminRequested ? .55 : 0;
   const fullMatch=!numberMismatch&&!!terms.length&&matched===terms.length;
   const literalTitle=name.normalize('NFKC').trim().toLowerCase()===String(query??'').normalize('NFKC').trim().toLowerCase();
   rows.push({point,label,distance,kind,fullMatch,numberMismatch,matched,correctionTitle:title.join(' '),key,score:(nearMatch?(joined?2:1):0)+matched*.85+titleMatch*.35+(literalTitle?1.5:0)+(numberMismatch?0:loose*.25)-index*.035+distanceBonus+localCountryBonus+kindBonus});
  }
  return compareSearchRows(rows);
 }
 function compareSearchRows(rows){
  return rows.sort((a,b)=>Number(b.fullMatch)-Number(a.fullMatch)||Number(a.numberMismatch)-Number(b.numberMismatch)||b.score-a.score).slice(0,PHOTON_VISIBLE);
 }
 function nearbyUrl(key,point){
  if(!Object.hasOwn(categories,key)||!validPoint(point))return null;
  const [lon,lat]=point.map(x=>x.toFixed(2));
  return 'https://photon.komoot.io/reverse?'+new URLSearchParams({lon,lat,radius:'6',limit:'12',osm_tag:'amenity:'+categories[key][0]});
 }
 function nearbyPlaces(data,key,origin,meters){
  if(!Object.hasOwn(categories,key)||!validPoint(origin)||!Array.isArray(data?.features))return [];
  const seen=new Set(), rows=[];
  for(const feature of data.features.slice(0,40)){
   const p=feature?.properties,point=feature?.geometry?.coordinates;
   if(feature?.geometry?.type!=='Point'||p?.osm_key!=='amenity'||p.osm_value!==categories[key][0]||!validPoint(point))continue;
   const name=cleanName(p.name,100);
   if(key==='mosque'&&p.extra?.religion!=='muslim'&&p.extra?.building!=='mosque'&&!/(مسجد|جامع|mosque|masjid)/iu.test(name))continue;
   const distance=meters(origin,point),id=point.join(',');
   if(!Number.isFinite(distance)||distance<0||distance>5000||seen.has(id))continue;
   seen.add(id);rows.push({name,point,distance});
  }
  return rows.sort((a,b)=>a.distance-b.distance).slice(0,6);
 }
 function interpolatePoint(from,to,t){
  const x=Math.max(0,Math.min(1,t)),lonDelta=((to[0]-from[0]+540)%360)-180;
  return [((from[0]+lonDelta*x+540)%360)-180,from[1]+(to[1]-from[1])*x];
 }
 function createMotionFixFilter(meters){
  let trusted=null,suspect=null,drawn=null,lastCourse=null,drawnAt=0;
  return {
   accept(point,timestamp,accuracy){
    if(trusted){
     const seconds=(timestamp-trusted.timestamp)/1000;
     // Only quarantine a gross jump with a recent comparison. Re-anchor after a
     // gap; require a second independent fix near a suspicious first reading.
     const impossible=seconds>=0&&seconds<=6&&meters(trusted.point,point)>
      240+seconds*140+accuracy+trusted.accuracy;
     if(impossible){
      if(!suspect||timestamp<=suspect.timestamp||timestamp-suspect.timestamp>4000||
         meters(suspect.point,point)>80+(timestamp-suspect.timestamp)*.05+accuracy+suspect.accuracy){
       if(!suspect||timestamp>=suspect.timestamp)suspect={point,timestamp,accuracy};
       return false;
      }
     }
    }
    trusted={point,timestamp,accuracy};suspect=null;return true;
   },
   display(point,timestamp,accuracy,speed,heading){
    const previousAt=drawnAt;
    if(drawnAt&&timestamp-drawnAt>6500){drawn=null;lastCourse=null}
    const still=Number.isFinite(speed)&&speed<1.4;
    if(!still&&Number.isFinite(heading))lastCourse=heading;
    // While effectively stationary, hold the displayed location within the
    // uncertainty envelope and retain the last reliable course, not GPS yaw.
    if(!still||!drawn||meters(drawn,point)>Math.max(5,Math.min(16,accuracy*.85)))drawn=point;
    drawnAt=timestamp;
    return {point:drawn,heading:still?lastCourse:heading,previousAt};
   },
   reset(){trusted=null;suspect=null;drawn=null;lastCourse=null;drawnAt=0}
  };
 }
 const validHeading=h=>Number.isFinite(h)&&h>=0&&h<360;
 function screenHeading(heading,bearing=0){
  return validHeading(heading)?((heading+(Number.isFinite(bearing)?bearing:0))%360+360)%360:null;
 }
 const markerShapes=['disc','arrow','car','bike','horizon'],markerPref='tabloh-driving-marker-v1';
 let chosenMarker='disc';
 try{const value=root.localStorage?.getItem(markerPref);if(markerShapes.includes(value))chosenMarker=value}catch{}
 const markerArt={
  // Top silhouette of Horizon Maps assets/models/arrow.glb, projected on XZ.
  horizon:'<path d="M1.35,18.60 1.18,19.39 1.26,19.90 1.55,20.24 2.04,20.39 2.53,20.39 3.52,20.20 7.04,18.93 8.44,18.52 9.98,18.21 11.37,18.09 13.40,18.14 15.41,18.48 16.96,18.93 20.04,20.06 21.47,20.39 21.96,20.39 22.45,20.24 22.62,20.09 22.82,19.62 22.80,19.23 22.65,18.60 22.40,17.96 21.80,16.77 14.99,4.97 14.23,3.84 13.48,3.03 12.74,2.55 12.00,2.40 11.26,2.55 10.52,3.03 9.77,3.84 9.34,4.45 2.50,16.25 1.79,17.54 1.35,18.60Z" stroke="#102744" stroke-width="1.8" fill="#58ffe2"/><path d="M1.35,18.60 1.18,19.39 1.26,19.90 1.55,20.24 2.04,20.39 2.53,20.39 3.52,20.20 7.04,18.93 8.44,18.52 9.98,18.21 11.37,18.09 13.40,18.14 15.41,18.48 16.96,18.93 20.04,20.06 21.47,20.39 21.96,20.39 22.45,20.24 22.62,20.09 22.82,19.62 22.80,19.23 22.65,18.60 22.40,17.96 21.80,16.77 14.99,4.97 14.23,3.84 13.48,3.03 12.74,2.55 12.00,2.40 11.26,2.55 10.52,3.03 9.77,3.84 9.34,4.45 2.50,16.25 1.79,17.54 1.35,18.60Z" fill="#58ffe2" stroke="#fff" stroke-width=".85"/><path d="M12 4.1V17Q16 17 21 19Z" fill="#008fbb"/>',
  disc:'<path d="M12 3 19 20 12 16 5 20Z" fill="white"/>',
  arrow:'<path d="M12 2 22 22 12 17 2 22Z" fill="#15bdfa" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>',
  car:'<path d="M5 8v8m14-8v8" fill="none" stroke="#132336" stroke-width="4" stroke-linecap="round"/><path d="M7 4Q12 1 17 4L19 9 18 20Q12 24 6 20L5 9Z" fill="#1dbcef" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 8h8l1 3H7Zm0 5h8v4H8Z" fill="#193751"/><path d="m7.6 6.3 2.1-.6m4.6 0 2.1.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><path d="M8 20h2m4 0h2" stroke="#ff5263" stroke-width="1.8" stroke-linecap="round"/>',
  bike:'<path d="M12 3v18" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M12 3v18" stroke="#1b2d43" stroke-width="3.7" stroke-linecap="round"/><path d="M12 6 16 9 14.4 14 13.5 18H10.5L9.6 14 8 9Z" fill="#1dbcef" stroke="white" stroke-width="1.2" stroke-linejoin="round"/><path d="M6.5 9.5h11" stroke="white" stroke-width="1.6" stroke-linecap="round"/><path d="M10.5 7.5h3" stroke="white" stroke-width="1.6" stroke-linecap="round"/><path d="M11 18h2" stroke="#ff5263" stroke-width="1.7" stroke-linecap="round"/>'
 };
 const markerSvg=key=>'<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">'+markerArt[key]+'</svg>';
 function vehicleIcon(L){
  return L.divIcon({className:'tabloh-vehicle-marker tabloh-vehicle-'+chosenMarker,html:'<span class="tabloh-vehicle-arrow" aria-hidden="true" hidden>'+markerSvg(chosenMarker)+'</span>',iconSize:[26,26],iconAnchor:[13,13]});
 }
 function paintVehicle(marker,map,heading){
  const arrow=marker?.getElement?.()?.firstElementChild;
  if(!arrow)return;
  const angle=screenHeading(heading,map?.getBearing?.());
  arrow.hidden=angle===null;marker.getElement?.()?.classList.toggle('tabloh-vehicle-oriented',angle!==null);
  arrow.style.transform=angle===null?'':'rotate('+angle+'deg)';
 }
 function followCenter(map,point,heading,enabled,zoom=map.getZoom()){
  if(!enabled||!validHeading(heading)||!map.project||!map.unproject||!map.getSize)return point;
  const offset=Math.min(100,map.getSize().y*.15),r=heading*Math.PI/180,p=map.project(point,zoom);
  const target=map.unproject([p.x+Math.sin(r)*offset,p.y-Math.cos(r)*offset],zoom);
  return [target.lat,target.lng];
 }
 function offscreen(map,point){
  if(!map?.latLngToContainerPoint||!map.getSize||!point)return false;
  const {x,y}=map.latLngToContainerPoint(point),size=map.getSize();
  return x<14||y<14||x>size.x-14||y>size.y-14;
 }
 function remainingLine(points,index){
  if(!Array.isArray(points)||points.length<2||!Number.isFinite(index)||index<=0)return points;
  if(index>=points.length-1)return [];
  const i=Math.floor(index);
  return [interpolatePoint(points[i],points[i+1],index-i),...points.slice(i+1)];
 }
 // Fractional route geometry index for a distance measured along the route.
 function routeIndexAt(cumulative,along){
  let lo=0,hi=cumulative.length-1;
  if(hi<1||along<=0)return 0;
  if(along>=cumulative[hi])return hi;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(cumulative[mid]<=along)lo=mid;else hi=mid}
  return lo+Math.min(1,Math.max(0,(along-cumulative[lo])/(cumulative[hi]-cumulative[lo]||1)));
 }
 // Match the *drawn* marker, not the next GPS fix. Search only near the
 // verified progress, with no rewind and no extrapolation past that fix.
 function routeCutForMarker(route,point,along,previous=0){
  if(!point||!Number.isFinite(along)||along<=0)return previous;
  const points=route.geometry.coordinates,cumulative=route.cumulative;
  const upper=routeIndexAt(cumulative,along);
  if(upper<=previous)return previous;
  const lower=Math.max(previous,routeIndexAt(cumulative,Math.max(0,along-260)));
  const longitudeScale=Math.max(.01,Math.cos(point[1]*Math.PI/180));
  let best=previous,nearest=40/111320;
  for(let i=Math.floor(lower);i<Math.min(points.length-1,Math.ceil(upper));i++){
   const a=points[i],b=points[i+1];
   const x=(b[0]-a[0])*longitudeScale,y=b[1]-a[1];
   const px=(point[0]-a[0])*longitudeScale,py=point[1]-a[1];
   const fraction=(px*x+py*y)/(x*x+y*y||1);
   const t=Math.max(0,lower-i,Math.min(1,upper-i,fraction));
   const d=Math.hypot(px-x*t,py-y*t);
   // Prefer the earlier branch when a route crosses itself.
   if(d<nearest-1e-10){nearest=d;best=i+t;}
  }
  return best;
 }
 root.TablohVehiclePresentation=Object.freeze({vehicleIcon,paintVehicle,followCenter,offscreen,remainingLine});
 const crossedHoldRadius=(x,y,px,py)=>Math.hypot(x-px,y-py)>10;

 const turnLabel={
  left:'لف شمال',right:'لف يمين','slight left':'خليك ناحية الشمال','slight right':'خليك ناحية اليمين',
  'sharp left':'لف شمال بحدة','sharp right':'لف يمين بحدة',straight:'كمّل على طول',uturn:'لف وارجع',
  roundabout:'ادخل الدوّار',arrive:'وصلت للوجهة'
 };
 function turnCue(m,arrived=false){
  const type=m?.type,mod=m?.modifier;
  let direction;
  if(arrived)direction='arrive';
  else if(type==='arrive'||type==='depart')direction='straight';
  else if(mod==='uturn')direction='uturn';
  else if(type==='roundabout'||type==='rotary')direction='roundabout';
  else if(Object.hasOwn(turnLabel,mod)&&mod!=='arrive'&&mod!=='roundabout')direction=mod;
  else return null;
  let label=turnLabel[direction];
  if(direction==='roundabout'&&Number.isInteger(m?.exit)&&m.exit>=1&&m.exit<=99)
   label='خد المخرج '+new Intl.NumberFormat('ar-EG').format(m.exit);
  return {direction,label};
 }
 const turnGlyphs={left:'↰',right:'↱','slight left':'↖','slight right':'↗','sharp left':'↰','sharp right':'↱',straight:'↑',uturn:'↶',roundabout:'⟳'};
 function createTurnMarker(L){
  let layer=null,key='';
  return {
   clear(){layer?.remove();layer=null;key=''},
   draw(map,turn,vehicle){
    const direction=turn?.direction,point=turn?.point;
    const glyph=Object.hasOwn(turnGlyphs,direction)?turnGlyphs[direction]:null;
    if(!map||!glyph||!validPoint(point)||!L.marker||!L.divIcon){this.clear();return}
    if(vehicle&&map.latLngToContainerPoint){const a=map.latLngToContainerPoint(vehicle),b=map.latLngToContainerPoint([point[1],point[0]]);if(Math.hypot(a.x-b.x,a.y-b.y)<38){this.clear();return}}
    const next=point.join(',')+':'+direction;
    if(next===key)return;
    this.clear();
    layer=L.marker([point[1],point[0]],{interactive:false,keyboard:false,zIndexOffset:250,
     icon:L.divIcon({className:'tabloh-map-next-turn',html:'<span aria-hidden="true">'+glyph+'</span>',iconSize:[28,28],iconAnchor:[14,14]})}).addTo(map);
    key=next;
   }
  };
 }
 root.TablohMapTurns=Object.freeze({create:createTurnMarker});
 // Spoken-only wording: keep map labels and maneuver timing unchanged.
 const AR_UNITS=['صِفر','واحِد','اِتْنين','تَلاتة','أَربعة','خَمسة','سِتّة','سَبعة','تَمانية','تِسعة','عَشرة'];
 const AR_TEENS=['حِداشَر','اِتْناشَر','تَلَتّاشَر','أَربَعتاشَر','خَمَستاشَر','سِتّاشَر','سَبَعتاشَر','تَمَنتاشَر','تِسَعتاشَر'];
 const AR_TENS=['','','عِشرين','تَلاتين','أَربعين','خَمسين','سِتّين','سَبعين','تَمانين','تِسعين'];
 const AR_HUNDREDS=['','مِيّة','مِيتين','تُلْتُمِيّة','أَربعُمِيّة','خُمسُمِيّة','سِتُّمِيّة','سَبعُمِيّة','تُمنُمِيّة','تِسعُمِيّة'];
 const AR_ORDINALS=['','الأَوَّل','التَّاني','التَّالِت','الرَّابِع','الخَامِس','السَّادِس','السَّابِع','التَّامِن','التَّاسِع','العَاشِر'];
 const AR_DIRECTIONS={left:'لِفّ شِمال',right:'لِفّ يِمين','slight left':'خَلِّيك ناحْيَة الشِّمال','slight right':'خَلِّيك ناحْيَة اليِمين','sharp left':'لِفّ شِمال بِحِدّة','sharp right':'لِفّ يِمين بِحِدّة',straight:'كَمِّل على طُول'};
 const AR_ROAD_WORDS=Object.freeze({طريق:'طَرِيق',محور:'مِحْوَر',كوبري:'كوبْري',شارع:'شارِع',ميدان:'مِيدَان',القاهرة:'القاهِرة',السويس:'السُّوَيْس',الدائري:'الدَّايِري',دمنهور:'دَمَنْهُور',الإسكندرية:'الإِسْكَنْدَرِيّة',الإسماعيلية:'الإِسْماعِيلِيّة'});
 function egyptianNumber(value){
  if(!Number.isInteger(value)||value<0||value>9999)return '';
  if(value<=10)return AR_UNITS[value];
  if(value<20)return AR_TEENS[value-11];
  if(value<100){const ones=value%10;return (ones?AR_UNITS[ones]+' و':'')+AR_TENS[Math.floor(value/10)]}
  const base=value>=1000?1000:100, first=Math.floor(value/base), rest=value%base;
  const head=base===100?AR_HUNDREDS[first]:first===1?'أَلف':first===2?'أَلفين':AR_UNITS[first]+' آلاف';
  return head+(rest?' و'+egyptianNumber(rest):'');
 }
 const egyptianMeters=value=>value===1?'مِتر واحِد':value===2?'مِترين':egyptianNumber(value)+' مِتر';
 function egyptianRoadName(value){
  const name=String(value||'').slice(0,100).replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/g,' ').trim();
  // No guessing translations for map references or Latin-only place names.
  if(!/\p{Script=Arabic}/u.test(name)||/\p{Script=Latin}/u.test(name))return '';
  return name.replace(/\p{L}[\p{L}\p{M}]*/gu,word=>Object.hasOwn(AR_ROAD_WORDS,word)?AR_ROAD_WORDS[word]:word)
   .replace(/[0-9٠-٩۰-۹]+/gu,token=>egyptianNumber(Number(token.replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)%16))))||token);
 }
 function arabicVoice(step,stage,distance){
  const m=step?.maneuver||{},mod=m.modifier;
  if(stage==='arrived')return 'وِصِلت لِوِجهْتَك.';
  if(stage==='arrival-approach'||m.type==='arrive')return 'قَرَّبت تِوصَل.';
  const side=typeof mod==='string'&&mod.includes('left')?' الشِّمال':typeof mod==='string'&&mod.includes('right')?' اليِمين':'';
  const exit=Number.isInteger(m.exit)&&m.exit>=1&&m.exit<=99?m.exit:null;
  let words, includeRoad=true;
  if(mod==='uturn'){words='لِفّ وِارْجَع في الاتِّجاه التَّاني';includeRoad=false}
  else if(m.type==='roundabout'||m.type==='rotary')words=exit?'في الدَّوّار، خُد المَخْرَج '+(AR_ORDINALS[exit]||'رَقَم '+egyptianNumber(exit)):'اِدخُل الدَّوّار';
  else if(m.type==='fork')words=side?'خَلِّيك ناحْيَة'+side:AR_DIRECTIONS.straight;
  else if(m.type==='on ramp'||m.type==='off ramp')words=(m.type==='on ramp'?'خُد المَدْخَل':'خُد المَخْرَج')+(side?' ناحْيَة'+side:'');
  else if(m.type==='merge')words='اِندَمِج مع الطَّريق'+(side?' ناحْيَة'+side:'');
  else if(m.type==='depart')words='اِتْحَرَّك قُدَّام';
  else words=Object.hasOwn(AR_DIRECTIONS,mod)?AR_DIRECTIONS[mod]:AR_DIRECTIONS.straight;
  const road=includeRoad?egyptianRoadName(step?.name):'';
  const delay=Number.isFinite(distance)?Math.max(1,Math.min(9999,Math.round(distance))):null;
  return (stage==='advance'&&delay?'بَعْد '+egyptianMeters(delay)+'، ':stage==='now'?'دِلْوَقتي، ':'')+words+(road?'، على '+road:'')+'.';
 }
 // Export a fixed schema, never GPS coordinates, destination, plate, address,
 // raw errors, device identity, URLs, connection names, or log history.
 function navigationDiagnostics(input={}){
  const state=(key,values)=>values.includes(input[key])?input[key]:'unknown';
  const metric=(value,max)=>Number.isFinite(value)&&value>=0?Math.min(max,Math.round(value)):null;
  return {
   schema:1,
   gps:state('gps',['fresh','approximate','stale','waiting','denied','inactive']),
   accuracyM:metric(input.accuracyM,10000),fixAgeSec:metric(input.fixAgeSec,86400),
   permission:state('permission',['precise','approximate','denied','not-checked']),
   speedSource:state('speedSource',['gps','obd','none']),
   heading:state('heading',['reliable','unavailable']),
   renderer:state('renderer',['maplibre','leaflet','not-open']),
   mapSource:state('mapSource',['openfreemap','osm-raster','local-vector','local-roads','none']),
   routeEngine:state('routeEngine',['geoapify','valhalla','ors','osrm','online','local','none']),
   network:state('network',['online','offline']),
   localMap:state('localMap',['ready','missing','unchecked']),
   localRouting:state('localRouting',['ready','roads-only','missing','unchecked']),
   activity:state('activity',['guiding','preview','idle']),
   lastError:state('lastError',['none','location-denied','location-unavailable','search-timeout','search-unavailable','route-timeout','route-unavailable','route-offline','voice-unavailable']),
   mapInitMs:metric(input.mapInitMs,60000),firstFixMs:metric(input.firstFixMs,60000),
   searchMs:metric(input.searchMs,60000),routeMs:metric(input.routeMs,60000),rerouteMs:metric(input.rerouteMs,60000)
  };
 }
 function approachLanes(step){
  const intersection=step?.intersections?.[0],lanes=intersection?.lanes,point=step?.maneuver?.location;
  if(!Array.isArray(point)||!Array.isArray(intersection?.location)||point.length!==2||
    !point.every((v,i)=>Number.isFinite(v)&&v===intersection.location[i])||!Array.isArray(lanes)||lanes.length<2||lanes.length>8)return [];
  const arrows={'slight left':'↖','slight right':'↗',straight:'↑',left:'←',right:'→','sharp left':'↰','sharp right':'↱',uturn:'↶'};
  if(!lanes.some(l=>l?.valid===true)||lanes.some(l=>typeof l?.valid!=='boolean'||!Array.isArray(l.indications)||
   l.indications.length!==1||!Object.hasOwn(arrows,l.indications[0])))return [];
  return lanes.map(l=>({arrow:arrows[l.indications[0]],valid:l.valid}));
 }
 const SAVED_ROUTES_KEY='3al-tabloh:saved-routes:v1',SAVED_ROUTE_LIMIT=3,SAVED_ROUTE_BYTES=384000;
 function cleanSavedRoute(core,raw){
  if(!core.valid(raw?.destination)||!Number.isSafeInteger(raw.at)||raw.at<0)return null;
  const value=raw.route,coords=value?.geometry?.coordinates,legs=value?.legs;
  if(value?.geometry?.type!=='LineString'||!Array.isArray(coords)||coords.length>24000||
     !Array.isArray(legs)||legs.length>11)return null;
  let steps=0;
  try{
   const compact={distance:value.distance,duration:value.duration,geometry:{type:'LineString',coordinates:coords},
    legs:legs.map(leg=>{
     if(!Array.isArray(leg?.steps)||(steps+=leg.steps.length)>1500)throw Error('saved-route-size');
     return {steps:leg.steps.map(step=>{
      const m=step?.maneuver;
      if(!core.valid(m?.location))throw Error('saved-route-maneuver');
      return {name:cleanName(step.name,100),distance:Number.isFinite(step.distance)&&step.distance>=0?step.distance:0,
       maneuver:{location:m.location,type:cleanName(m.type,24),modifier:cleanName(m.modifier,24),
        ...(Number.isInteger(m.exit)&&m.exit>0&&m.exit<=20?{exit:m.exit}:{})}};
     })};
    })};
   if(['valhalla','geoapify','ors','osrm'].includes(value.provider))compact.provider=value.provider;
   if(value.source==='downloaded'){compact.source='downloaded';compact.area=cleanName(value.area,100);}
   if(value.tablohNativePlan===true){
    if(!['auto','motorcycle'].includes(value.tablohCosting)||!Array.isArray(value.tablohVia))return null;
    Object.assign(compact,{tablohNativePlan:true,tablohCosting:value.tablohCosting,tablohVia:value.tablohVia});
   }
   if(!Number.isFinite(compact.distance)||!Number.isFinite(compact.duration)||!coords.length||
      !core.valid(coords.at(-1))||core.meters(raw.destination,coords.at(-1))>300)return null;
   const valueToStore={at:raw.at,destination:raw.destination,label:cleanName(raw.label,100),route:compact};
   if(JSON.stringify(valueToStore).length>SAVED_ROUTE_BYTES)return null;
   core.route(compact);return valueToStore;
  }catch{return null}
 }
 function readSavedRoutes(core,text){
  if(typeof text!=='string'||text.length>SAVED_ROUTE_BYTES*SAVED_ROUTE_LIMIT+20)return [];
  try{const data=JSON.parse(text);return Array.isArray(data)?data.slice(0,SAVED_ROUTE_LIMIT).map(value=>cleanSavedRoute(core,value)).filter(Boolean):[]}
  catch{return []}
 }
 if(typeof module==='object'&&module.exports)module.exports={cleanSavedRoute,readSavedRoutes,approachLanes,navigationDiagnostics,parseRecents,parseCoordinateQuery,photonQuery,photonQueryVariants,safeSearchCorrection,photonSearchUrl,photonResults,localRoadResults,fetchPhotonSearch,parsePlaces,parseFavorites,nearbyUrl,nearbyPlaces,interpolatePoint,createMotionFixFilter,zoomForSpeed,turnZoom,crossedHoldRadius,turnCue,arabicVoice,egyptianNumber,egyptianRoadName,screenHeading,followCenter,offscreen,remainingLine,routeIndexAt,routeCutForMarker};
 function mountNavigation(late=false){
  const doc=root.document,panel=doc.getElementById('navigationPanel'),core=root.TablohNavigationCore,L=root.L;
  if(!panel)return;
  if(!core||!L){const notice=doc.createElement('p');notice.setAttribute('role','alert');notice.textContent=doc.documentElement.lang==='en'?'Internal map is unavailable. External directions remain available.':'الخريطة الداخلية غير متاحة؛ يمكنك استخدام الملاحة الخارجية.';panel.append(notice);if(late)panel.open=true;return false}
  const en=doc.documentElement.lang==='en',say=(a,b)=>en?b:a;
  let map,tiles,position,destination,marker,positionMarker,routeLayer,route,watch=null,lastRoute=0,generation=0,stepIndex=1,offRoute=0,enabled=false,requesting=false,guiding=false,following=false,matched=null,matchedFix=null,lastReroute=0,routeRequest=null,offlineMode=false,region=null,positionAt=0,locationGeneration=0,selectedText='',positionAccuracy=null,positionSpeed=null,suspendedFollow=null;
  const spoken=new Set();
  let startPoint=null,startMarker=null,startLabel='',searchTarget='destination',pinTarget='destination',planOpen=false,editingDestination=false;
  let returnToQuick=false,quickTrigger=null;
  let routeChoices=[],routeChoicesOpen=false,routeChoicesApproximate=false,routeChoiceRevision=0;
  let routeChoiceLayers=[],refreshingChoices=null;
  const stage=doc.getElementById('navJourney'),settings=doc.getElementById('navSettings'),input=doc.getElementById('navDestination');
  if(!stage||!settings||!input)return;
  input.placeholder=say('رايح فين؟','Where to?');
  input.enterKeyHint='search';
  const safe=()=>doc.body.dataset.drivingSafety!=='active';
  const measureNow=()=>root.performance?.now?.()??Date.now();
  const navMetrics={lastError:'none',speedSource:'none'};
  let gpsMeasureStart=null,lastMeasureFix=null,navPermission='not-checked';
  root.addEventListener('tabloh-speed',event=>{
   const source=event.detail?.source;
   navMetrics.speedSource=source==='gps'||source==='obd'?source:'none';
  });
  let previewAfterFix=false,pausedForPermission=false,locationDeadline=null,mapFix=null,mapFixAt=0,retryAction=null,mapZoom=16,lastZoomAt=0,manualZoom=false,autoZoom=false,recenterPending=false;
  const controls=doc.createElement('div');controls.className='tabloh-nav-tools tabloh-nav-flow';const mapBox=doc.createElement('div');mapBox.className='tabloh-map';mapBox.setAttribute('aria-label',say('خريطة الملاحة','Navigation map'));
  const status=doc.createElement('p'),guidance=doc.createElement('section'),cue=doc.createElement('p'),distanceLabel=doc.createElement('strong'),progress=doc.createElement('p'),results=doc.createElement('div'),alternatives=doc.createElement('div');status.setAttribute('role','status');guidance.className='tabloh-nav-guidance';guidance.hidden=true;cue.className='tabloh-nav-cue';cue.setAttribute('aria-live','polite');distanceLabel.className='tabloh-nav-distance';const turnIcon=doc.createElement('span');turnIcon.className='tabloh-nav-turn-icon';turnIcon.setAttribute('aria-hidden','true');guidance.append(turnIcon,distanceLabel,cue,progress);progress.className='tabloh-nav-progress';results.className='tabloh-nav-results';
  function button(text,action,parent=controls){const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=action;parent.append(b);return b}
  function iconAction(b,shape,label=b.textContent){
   b.classList.add('tabloh-map-icon-action');b.title=label;b.setAttribute('aria-label',label);
   b.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shape+'</svg>';
   return b;
  }
  let onlineConsent=false,savedRouteOnly=false;
  try{onlineConsent=root.localStorage?.getItem(ONLINE_MAP_CONSENT)==='accepted'}catch{}
  function rememberOnline(){
   onlineConsent=true;
   try{root.localStorage?.setItem(ONLINE_MAP_CONSENT,'accepted')}catch{}
  }
  function allowOnline(){
   if(!safe())return false;
   if(onlineConsent)return true;
   if(!root.confirm(say('الخرائط أونلاين تستخدم خدمات خارجية لعرض الخريطة والبحث وحساب الطريق. التفاصيل في إعدادات الملاحة.','Online maps use external providers to display maps, search and calculate routes. See navigation settings for details.')))return false;
   rememberOnline();
   return true;
  }
  function enable(initialView){
   if(enabled)return true;
   if(!safe()||(!savedRouteOnly&&!allowOnline()))return false;
   const began=measureNow();enabled=true;mapBox.hidden=false;initMap(initialView);
   navMetrics.mapInitMs=measureNow()-began;refreshRendererChoice?.();return true;
  }
  async function previewRoute(){
   if(!safe()||!destination||requesting)return;
   clearRetry();cancelLocationWait();
   if(startPoint||isFresh()||freshMapFix()){await calculateRoute();return}
   previewAfterFix=true;
   status.textContent=say('بانتظار موقع حديث لمعاينة المسار…','Waiting for a recent location to preview the route…');
   await requestLocation();
  }
  const searchActions=doc.createElement('div');searchActions.className='tabloh-nav-tools tabloh-search-actions tabloh-search-line';
  const searchStatus=doc.createElement('p');searchStatus.className='tabloh-search-status';searchStatus.setAttribute('role','status');
  input.setAttribute('aria-describedby','navSearchStatus');searchStatus.id='navSearchStatus';
  const onlinePrompt=doc.createElement('div');onlinePrompt.className='tabloh-search-consent';onlinePrompt.hidden=true;
  const onlineCopy=doc.createElement('p');onlinePrompt.append(onlineCopy);
  const privacyLink=doc.createElement('a');privacyLink.href='../privacy/index.html';privacyLink.textContent=say('الخصوصية','Privacy');onlinePrompt.append(privacyLink);
  let pendingOnline=null;
  const allowSearch=button(say('ابحث أونلاين','Search online'),()=>{
   const pending=pendingOnline;if(!safe()||!pending)return;
   pendingOnline=null;onlinePrompt.hidden=true;rememberOnline();pending();
  },onlinePrompt);
  button(say('مش دلوقتي','Not now'),()=>{
   pendingOnline=null;onlinePrompt.hidden=true;searchStatus.textContent='';
   if(panel.classList.contains('tabloh-map-consent-only')){closeBigMap();return}
   search.focus?.({preventScroll:true});
  },onlinePrompt);
  function requestOnline(kind,action){
   if(!safe())return;
   if(onlineConsent||offlineMode){action();return}
   pendingOnline=action;
   onlineCopy.textContent=kind==='search'
    ?say('البحث أونلاين يرسل اسم المكان لخدمة البحث من غير موقعك.','Online search sends the place name to the search provider without your location.')
    :say('لعرض الخريطة وحساب الطريق أونلاين، نرسل المنطقة المعروضة ونقطتي المسار لخدمات الخرائط.','For online maps and directions we share the area shown and route endpoints with map providers.');
   allowSearch.textContent=kind==='search'?say('ابحث أونلاين','Search online'):say('اعرض الخريطة','Show the map');
   onlinePrompt.hidden=false;
  }
  function runSearch(){
   if(!safe()||!input.value.trim()||searchRequest)return;
   setSearchExtras(false);
   if(savedRouteOnly){void find();return}
   const coordinates=parseCoordinateQuery(input.value);
   if(coordinates===null){coordinateOutOfRange();return}
   clearTimeout(suggestionTimer);
   if(!coordinates&&root.navigator?.onLine===false&&!offlineMode&&showDistrictResults(input.value.trim()))return;
   requestOnline(coordinates?'map':'search',()=>{if(input.value.trim()&&enable()){clearRetry();void find()}});
  }
  const search=button(say('بحث عن الوجهة','Search destination'),runSearch,searchActions);
  iconAction(search,'<circle cx="10" cy="10" r="5.5"/><path d="m14 14 5 5"/>');
  const retrySearch=button(say('حاول البحث تاني','Retry search'),runSearch,searchActions);retrySearch.hidden=true;
  iconAction(retrySearch,'<path d="M20 11a8 8 0 1 1-3-6M20 4v7h-7"/>');
  const openGoogle=doc.createElement('a');openGoogle.className='tabloh-search-external';openGoogle.hidden=true;
  openGoogle.target='_blank';openGoogle.rel='noopener noreferrer';openGoogle.referrerPolicy='no-referrer';
  openGoogle.textContent=say('ابحث في Google Maps','Search in Google Maps');
  openGoogle.addEventListener('click',event=>{if(!safe()||!input.value.trim())event.preventDefault()});
  function setSearchStatus(message,canRetry=false,canOpenExternal=false){
   searchStatus.textContent=message;retrySearch.hidden=!canRetry;search.hidden=canRetry;
   openGoogle.hidden=!canOpenExternal;
   if(canOpenExternal)openGoogle.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(input.value.trim());
   else openGoogle.removeAttribute?.('href');
  }
  const retry=button(say('حاول تاني','Try again'),()=>{if(safe()&&retryAction)void retryAction()});retry.id='navRouteRetry';retry.hidden=true;
  function showRetry(action){retryAction=action;retry.hidden=false}
  function clearRetry(){retryAction=null;retry.hidden=true}
  const calculate=button(say('معاينة المسار','Preview route'),()=>void previewRoute());calculate.className='tabloh-nav-preview';calculate.disabled=true;
  const start=button(say('ابدأ','Start guidance'),beginGuidance);start.className='tabloh-nav-start';start.hidden=true;start.disabled=true;
  const stopButton=button(say('إيقاف التوجيه','Stop guidance'),()=>void stop());stopButton.className='tabloh-nav-stop';stopButton.hidden=true;
  doc.addEventListener('tabloh-end-map-guidance',()=>{
   if(guiding&&doc.body.dataset.runtime==='drive')void stop();
  });
  const mapTools=doc.createElement('div');mapTools.className='tabloh-nav-map-tools';
  const planBar=doc.createElement('section');planBar.className='tabloh-route-plan';planBar.hidden=true;
  const startValue=doc.createElement('bdi'),endValue=doc.createElement('bdi');
  const fromRow=button('',()=>toggleOriginChoices(),planBar);fromRow.className='tabloh-plan-row';
  const toRow=button('',()=>showPlanSearch('destination'),planBar);toRow.className='tabloh-plan-row';
  function pinRow(row,title,value){
   const label=doc.createElement('span');label.className='tabloh-plan-label';label.textContent=title;
   row.replaceChildren(label,value);
  }
  pinRow(fromRow,say('من','From'),startValue);pinRow(toRow,say('إلى','To'),endValue);
  const originChoices=doc.createElement('div');originChoices.className='tabloh-origin-choices';originChoices.hidden=true;
  planBar.append(originChoices);
  const startHere=button(say('استخدم موقعي كبداية','Use my location as start'),()=>setPlannedStart(null,''),originChoices);
  button(say('بحث','Search'),()=>showPlanSearch('start'),originChoices);
  button(say('تحديد البداية من الخريطة','Choose start on map'),()=>pickStartOnMap(),originChoices);
  const planLaunch=button(say('رايح فين؟','Where to?'),()=>showPlanSearch('destination'),mapTools);
  planLaunch.className='tabloh-plan-launch';
  const fullRouteAction=button('',()=>{
   if(guiding)return;
   if(route&&startPoint){setPlannedStart(null,'');return}
   if(route){beginGuidance();return}
   void previewRoute();
  },planBar);
  fullRouteAction.className='tabloh-full-plan-action';fullRouteAction.hidden=true;
  const planInfo=doc.createElement('p');planInfo.className='tabloh-quick-note';planInfo.setAttribute('role','status');
  const quickPanel=doc.createElement('aside');quickPanel.className='tabloh-quick-nav';quickPanel.id='tablohQuickNav';quickPanel.hidden=true;
  quickPanel.setAttribute('aria-label',say('بحث سريع عن وجهة','Quick destination search'));
  const quickHead=doc.createElement('header'),quickTitle=doc.createElement('strong'),quickBody=doc.createElement('div'),quickRoutes=doc.createElement('div');
  quickTitle.textContent=say('الاتجاهات السريعة','Quick directions');quickHead.append(quickTitle);
  const quickExpand=button(say('ملء الشاشة','Full screen'),()=>openBigMap({detail:{trigger:quickTrigger,fromQuick:true}}),quickHead);
  iconAction(quickExpand,'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>');
  const quickClose=button(say('إغلاق','Close'),()=>closeQuick(true),quickHead);
  iconAction(quickClose,'<path d="M6 6l12 12m0-12L6 18"/>');
  quickBody.className='tabloh-quick-body';quickRoutes.className='tabloh-quick-routes';
  quickPanel.append(quickHead,quickBody,quickRoutes,planInfo);doc.body.append(quickPanel);
  const planDirections=button(say('الاتجاهات','Directions'),()=>openPlan(),controls);planDirections.className='tabloh-plan-directions';planDirections.hidden=true;
  const startFromHere=button(say('احسب من موقعي','Route from my location'),()=>setPlannedStart(null,''),controls);startFromHere.hidden=true;
  function alignQuick(){
   if(quickPanel.hidden)return;
   const card=doc.querySelector('.auto-nav'),mapCard=card?.querySelector('.nav-compass');
   if(!mapCard)return;
   const b=mapCard.getBoundingClientRect(),w=root.innerWidth,h=root.visualViewport?.height||root.innerHeight;
   const left=Math.max(0,b.left-8),right=Math.max(0,w-b.right-8);
   if(w>h&&Math.max(left,right)>=216){
    const side=right>=left,width=Math.min(414,Math.max(left,right)-8);
    quickPanel.dataset.layout='side';quickPanel.style.left=(side?b.right+8:Math.max(8,b.left-width-8))+'px';
    quickPanel.style.top=Math.max(8,b.top)+'px';quickPanel.style.width=width+'px';quickPanel.style.maxHeight=Math.max(100,Math.min(b.bottom,h-8)-Math.max(8,b.top))+'px';
   }else{
    const edge=Math.max(8,Math.min(b.left,w-230)),top=Math.max(8,Math.min(b.bottom+7,h-Math.min(235,h*.42)));
    quickPanel.dataset.layout='below';quickPanel.style.left=edge+'px';quickPanel.style.top=top+'px';
    quickPanel.style.width=Math.min(w-edge-8,Math.max(216,b.width))+'px';
    quickPanel.style.maxHeight=Math.max(105,h-top-8)+'px';
   }
  }
  function closeQuick(restore=false){
   if(quickPanel.hidden)return;
   quickPanel.hidden=true;quickTrigger?.setAttribute('aria-expanded','false');
   if(restore)quickTrigger?.focus?.({preventScroll:true});
   extras.append(picker);stage.append(planBar);stage.insertBefore?.(alternatives,guidance);
  }
  function openQuick(trigger){
   if(!safe()||guiding)return;
   if(!quickPanel.hidden){closeQuick(true);return;}
   quickTrigger=trigger||doc.querySelector('[data-choose-destination]');quickTrigger?.setAttribute('aria-expanded','true');quickTrigger?.setAttribute('aria-controls',quickPanel.id);
   panel.open=false;quickPanel.hidden=false;
   quickBody.append(planBar,picker);quickRoutes.append(alternatives);
   if(searchTarget==='start')showPlanSearch('destination');
   syncPlan();alignQuick();quickClose.focus?.({preventScroll:true});
  }
  root.addEventListener('resize',alignQuick);
  root.addEventListener('scroll',alignQuick,true);
  root.visualViewport?.addEventListener('resize',alignQuick);
  doc.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&!quickPanel.hidden){event.preventDefault();closeQuick(true);}
  });
  function toggleOriginChoices(){
   if(!safe()||guiding)return;
   originChoices.hidden=!originChoices.hidden;fromRow.setAttribute('aria-expanded',String(!originChoices.hidden));
   if(!quickPanel.hidden)alignQuick();else{measurePlan();resizeMap();}
  }
  function syncPlan(){
   const has=!!destination,open=planOpen&&has&&!guiding;
   quickPanel.dataset.hasDestination=String(has);quickPanel.dataset.hasRoute=String(!!route);quickPanel.dataset.searchTarget=searchTarget;
   quickPanel.dataset.editDestination=String(editingDestination);
   planLaunch.hidden=has||guiding||editingDestination;
   planBar.hidden=!open;planDirections.hidden=!has||planOpen||guiding;
   panel.classList.toggle('tabloh-has-plan',open);
   fullRouteAction.hidden=!open||!quickPanel.hidden||pinTarget==='start';
   fullRouteAction.textContent=route?(startPoint?say('احسب من موقعي','Route from my location'):say('ابدأ','Start')):say('معاينة المسار','Preview route');
   fullRouteAction.disabled=requesting||!!(route&&!startPoint&&!isFresh());
   calculate.classList.toggle('tabloh-planner-calculation',!!(quickTrigger||panel.classList.contains('tabloh-map-expanded')));
   calculate.hidden=guiding||!planOpen&&(!!quickTrigger&&!quickPanel.hidden||panel.classList.contains('tabloh-map-expanded'));
   startValue.textContent=startPoint?startLabel:say('موقعي الحالي','My location');
   endValue.textContent=selectedText||say('اختار وجهة','Choose destination');
   startValue.title=startValue.textContent;endValue.title=endValue.textContent;
   startHere.setAttribute('aria-pressed',String(!startPoint));
   startFromHere.hidden=!route||!startPoint||guiding;
   if(startPoint&&!guiding)start.hidden=true;
   if(open&&!quickPanel.hidden)setText(planInfo,route?(fmtMinutes(route.duration)+' · '+fmtDistance(route.distance)):status.textContent);
   if(!quickPanel.hidden)alignQuick();
   else if(open)measurePlan();
  }
  function measureToolbar(){
   if(!panel.classList.contains('tabloh-map-expanded'))return;
   const toolbar=mapTools.getBoundingClientRect(), viewport=stage.getBoundingClientRect();
   const height=Math.ceil(toolbar.bottom-viewport.top)+7;
   if(toolbar.height>0&&Number.isFinite(height)&&height>=48&&height<=220){
    const value=height+'px';
    if(stage.style?.getPropertyValue?.('--tabloh-toolbar-edge')!==value)
     stage.style?.setProperty('--tabloh-toolbar-edge',value);
   }
  }
  function measurePlan(){
   measureToolbar();
   if(quickPanel.hidden&&!planBar.hidden&&panel.classList.contains('tabloh-map-expanded')){
    const plan=planBar.getBoundingClientRect(),viewport=stage.getBoundingClientRect();
    if(plan.height>0){
     stage.style?.setProperty('--tabloh-plan-height',Math.ceil(plan.height)+'px');
     stage.style?.setProperty('--tabloh-plan-edge',Math.ceil(plan.bottom-viewport.top+9)+'px');
    }
   }
  }
  function openPlan(){
   if(!safe()||!destination||guiding)return;
   planOpen=true;pinTarget='destination';restoreDestinationField();originChoices.hidden=true;
   if(quickPanel.hidden&&panel.classList.contains('tabloh-map-expanded')){panel.classList.remove('tabloh-map-show-options');openPicker.setAttribute('aria-expanded','false');resizeMap();}
   syncPlan();void previewRoute();
  }
  let destinationDraft='';
  input.addEventListener('input',()=>{if(searchTarget==='destination')destinationDraft=input.value.slice(0,256)});
  function restoreDestinationField(){
   searchTarget='destination';editingDestination=false;input.placeholder=say('رايح فين؟','Where to?');
   input.value=destinationDraft||selectedText;results.replaceChildren();setSearchStatus('');
  }
  function showPlanSearch(target){
   if(!safe()||guiding)return;
   searchGeneration++;searchRequest?.abort();searchRequest=null;search.disabled=false;
   setSearchExtras(false);
   searchTarget=target;editingDestination=target==='destination';pinTarget=target;originChoices.hidden=true;results.replaceChildren();setSearchStatus('');
   input.placeholder=target==='start'?say('ابدأ منين؟','Where from?'):say('رايح فين؟','Where to?');
   input.value=target==='start'?'':destinationDraft||selectedText;
   if(quickPanel.hidden&&panel.classList.contains('tabloh-map-expanded')){setRouteChoicesOpen(false);panel.classList.add('tabloh-map-show-options');openPicker.setAttribute('aria-expanded','true');resizeMap();}
   syncPlan();
  }
  function pickStartOnMap(){
   if(!safe()||guiding)return;
   returnToQuick=!quickPanel.hidden;
   const trigger=quickTrigger||fromRow;
   openBigMap({detail:{trigger,startPin:true}});
  }
  function setPlannedStart(point,label){
   if(!safe()||guiding||!destination||point&&!core.valid(point))return;
   startPoint=point;paintStartPoint();startLabel=point?(label||point[1].toFixed(5)+', '+point[0].toFixed(5)):'';
   originChoices.hidden=true;fromRow.setAttribute('aria-expanded','false');restoreDestinationField();
   invalidateRoute();lastRoute=-Infinity;syncPlan();
   if(returnToQuick){returnToQuick=false;closeBigMap();openQuick(quickTrigger);}
   else if(panel.classList.contains('tabloh-map-expanded')){panel.classList.remove('tabloh-map-show-options');openPicker.setAttribute('aria-expanded','false');resizeMap();}
   void previewRoute();
  }
  function paintStartPoint(){
   if(nativeMap){nativeMap.start();return}
   startMarker?.remove();startMarker=null;
   if(startPoint&&map)startMarker=L.circleMarker([startPoint[1],startPoint[0]],{radius:7,color:'#fff',weight:2,fillColor:'#6e4aa0',fillOpacity:1,interactive:false}).addTo(map);
  }
  function selectPlanPoint(point,label){
   if(searchTarget==='start'||pinTarget==='start'){pinTarget='destination';setPlannedStart(point,label);return;}
   const changing=planOpen;
   editingDestination=false;select(point,label);
   if(quickPanel.hidden&&panel.classList.contains('tabloh-map-expanded')&&!planOpen){
    panel.classList.add('tabloh-map-show-options');openPicker.setAttribute('aria-expanded','true');resizeMap();
   }
   if(changing){lastRoute=-Infinity;void previewRoute()}
  }
  if(root.MutationObserver)new root.MutationObserver(()=>{
   if(!quickPanel.hidden){setText(planInfo,route?(fmtMinutes(route.duration)+' · '+fmtDistance(route.distance)):status.textContent);alignQuick()}
  }).observe(status,{subtree:true,childList:true,characterData:true});
  const activate=button(say('اختيار من الخريطة','Choose on map'),()=>requestOnline('map',()=>{
   if(!enable())return;
   const message=say('اضغط على الخريطة لاختيار الوجهة.','Tap the map to choose a destination.');
   setSearchStatus(message);status.textContent=message;
   if(panel.classList.contains('tabloh-map-expanded')){
    panel.classList.remove('tabloh-map-show-options');openPicker.setAttribute('aria-expanded','false');resizeMap();
   }
   mapBox.scrollIntoView?.({block:'nearest'});
  }),searchActions);
  const locateLabel=say('موقعي','My location');
  const follow=button(locateLabel,()=>void locate(),mapTools);
  follow.className='tabloh-map-recenter';
  follow.title=locateLabel;
  iconAction(follow,'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>');
  function refreshFollow(){
   const outside=!following&&guiding&&!nativeMap&&offscreen(map,markerPoint?[markerPoint[1],markerPoint[0]]:null);
   const label=outside?say('الرجوع لموقعي','Return to my location'):locateLabel;
   follow.classList.toggle('tabloh-return-to-location',outside);
   follow.setAttribute('aria-label',label);follow.title=label;
  }
  const MAP_FOLLOW_DELAY=10000;
  let mapFollowTimer=null,mapFollowDue=0,nativeMapTouch=false;
  const mapPointers=new Set();
  function cancelMapFollow(reset=false){
   clearTimeout(mapFollowTimer);mapFollowTimer=null;
   if(reset){mapFollowDue=0;mapPointers.clear();nativeMapTouch=false;}
  }
  function scheduleMapFollow(resetClock=false){
   cancelMapFollow();
   if(!guiding||following||!mapFollowDue)return;
   if(resetClock)mapFollowDue=Date.now()+MAP_FOLLOW_DELAY;
   if(!mapIsVisible()||mapPointers.size||nativeMapTouch)return;
   mapFollowTimer=setTimeout(()=>{
    mapFollowTimer=null;
    const fix=freshMapFix();
    if(guiding&&!following&&mapIsVisible()&&!mapPointers.size&&!nativeMapTouch&&fix&&!fix.approximatePermission&&fix.accuracy<=50){
     centerOnPosition([fix.point[1],fix.point[0]]);
    }
   },Math.max(0,mapFollowDue-Date.now()));
  }
  function exploreMap(){
   following=false;cancelMotion();compass?.setExploring(true);
   if(guiding){mapFollowDue=Date.now()+MAP_FOLLOW_DELAY;scheduleMapFollow()}
   refreshFollow();
  }
  function centerOnPosition(point){
   cancelMapFollow(true);
   following=true;recenterPending=false;compass?.setExploring(false);refreshFollow();
   const zoom=map.getZoom();
   if(guiding)mapZoom=zoom;
   if(!guiding&&zoom<15){
    autoZoom=true;try{map.setView(point,15,{animate:false})}finally{autoZoom=false}
   }else if(guiding&&nativeMap){nativeMap.recenter([point[1],point[0]],latestHeading);}
   else if(guiding&&compass&&positionMarker)paintTrackedFix([point[1],point[0]],latestHeading,true);
   else map.panTo(point,{animate:false});
  }
  async function locate(){
   if(!safe()||!enable())return;
   cancelMapFollow(true);
   const fix=freshMapFix();
   if(fix){
    clearRetry();
    const point=lastKnown||fix.point;
    if(!guiding){
     // A drag can interrupt the marker animation before it reaches the latest displayed fix.
     cancelMotion();
     if(nativeMap)nativeMap.vehicle(point,false);
     else paintMarker(point);
    }
    centerOnPosition([point[1],point[0]]);
    return;
   }
   if(recenterPending)return;
   clearRetry();cancelLocationWait();
   following=true;recenterPending=true;
   status.textContent=say('جارٍ تحديد موقعك…','Finding your location…');
   await requestLocation();
  }
  const settingsDialog=doc.createElement('dialog');settingsDialog.id='navSettingsDialog';settingsDialog.className='tabloh-nav-settings-dialog';settingsDialog.setAttribute('aria-labelledby','navSettingsHeading');
  const settingsHead=doc.createElement('header');settingsHead.className='cockpit-dialog-heading';
  const settingsHeading=doc.createElement('h2');settingsHeading.id='navSettingsHeading';settingsHeading.textContent=say('إعدادات الملاحة','Navigation settings');settingsHead.append(settingsHeading);
  const dismissSettings=button(say('إغلاق','Close'),()=>settingsDialog.close(),settingsHead);
  settingsDialog.append(settingsHead);
  let settingsLauncher=null;
  function openSettings(trigger){
   if(!safe()||settingsDialog.open)return;
   closeQuick();
   settingsLauncher=trigger||doc.activeElement;
   settingsDialog.showModal();
   settingsDialog.scrollTop=0;settingsDialog.dispatchEvent(new Event('tabloh-nav-settings-opened'));dismissSettings.focus({preventScroll:true});resizeMap();
  }
  settingsDialog.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();settingsDialog.close()}
  });
  settingsDialog.addEventListener('close',()=>{
   const launcher=settingsLauncher;settingsLauncher=null;resizeMap();
   if(launcher?.isConnected&&launcher.getClientRects().length)launcher.focus({preventScroll:true});
  });
  doc.addEventListener('tabloh-open-navigation-settings',event=>openSettings(event.detail?.trigger));
  if(root.MutationObserver)new root.MutationObserver(()=>{
   if(!safe()&&settingsDialog.open)settingsDialog.close();
  }).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  const settingsTools=doc.createElement('div');settingsTools.className='tabloh-nav-tools tabloh-settings-actions';
  const guidanceSettings=doc.createElement('div');guidanceSettings.className='tabloh-nav-tools tabloh-settings-actions';
  const navVoiceKey='tabloh.nav.voiceMode.v1';
  const voiceModes=[
   ['full',say('صوت كامل','Full guidance'),'<path d="M15 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>'],
   ['alerts',say('التنبيهات فقط','Alerts only'),'<path d="M18 7v6m0 4h.01"/>'],
   ['mute',say('كتم','Mute'),'<path d="m16 9 5 6m0-6-5 6"/>']
  ];
  let voiceMode='full',voiceTrigger=null;
  try{const saved=root.localStorage?.getItem(navVoiceKey);if(voiceModes.some(([id])=>id===saved))voiceMode=saved}catch{}
  const voicePopup=doc.createElement('div');voicePopup.id='tablohMapVoiceChoices';voicePopup.hidden=true;voicePopup.className='tabloh-map-voice-choices';
  voicePopup.setAttribute('role','group');voicePopup.setAttribute('aria-label',say('وضع صوت الملاحة','Navigation audio mode'));
  const voiceButton=button('',()=>toggleVoice(voiceButton),guidanceSettings);
  const voiceShortcut=button('',()=>toggleVoice(voiceShortcut),mapTools);voiceShortcut.className='tabloh-map-voice';
  const voiceSelectors=new Map();
  for(const [id,label] of voiceModes){
   const choice=button(label,()=>{
    if(voiceTrigger===voiceButton&&!safe())return;
    if(voiceMode!==id){
     cancelVoice();voiceMode=id;
     try{root.localStorage?.setItem(navVoiceKey,id)}catch{}
    }
    dismissVoice(true);showVoiceSetting();
   },voicePopup);
   voiceSelectors.set(id,choice);
  }
  function dismissVoice(restoreFocus=false){
   if(!voiceTrigger)return false;
   const trigger=voiceTrigger;voiceTrigger=null;voicePopup.hidden=true;
   trigger.setAttribute('aria-expanded','false');resizeMap();
   if(restoreFocus)trigger.focus?.({preventScroll:true});
   return true;
  }
  function toggleVoice(trigger){
   if(voiceTrigger===trigger){dismissVoice(true);return}
   if(trigger===voiceButton&&!safe())return;
   dismissVoice();voiceTrigger=trigger;
   trigger.parentNode.append(voicePopup);
   voicePopup.hidden=false;trigger.setAttribute('aria-expanded','true');resizeMap();
   voiceSelectors.get(voiceMode)?.focus?.({preventScroll:true});
  }
  function showVoiceSetting(){
   const label=say('صوت الملاحة','Navigation audio');
   const [,mode,icon]=voiceModes.find(([id])=>id===voiceMode);
   voiceButton.textContent=label+' · '+mode;
   voiceButton.setAttribute('aria-label',label+' · '+mode);
   iconAction(voiceShortcut,'<path d="M3 9h4l5-5v16l-5-5H3z"/>'+icon,label+' · '+mode);
   for(const trigger of [voiceButton,voiceShortcut]){
    trigger.dataset.navVoiceToggle='1';trigger.setAttribute('aria-controls',voicePopup.id);
    trigger.setAttribute('aria-expanded',String(trigger===voiceTrigger));
   }
   for(const [id,choice] of voiceSelectors)choice.setAttribute('aria-pressed',String(voiceMode===id));
  }
  doc.addEventListener('click',event=>{
   if(voiceTrigger&&!voicePopup.contains?.(event.target)&&!voiceButton.contains?.(event.target)&&!voiceShortcut.contains?.(event.target))dismissVoice();
  },true);
  settingsDialog.addEventListener('close',()=>dismissVoice());
  showVoiceSetting();
  button(say('تسجيل رحلة','Record a trip'),()=>{if(!safe())return;
   settingsDialog.close();const b=doc.querySelector('[data-trip-command="start"]');
   if(b){const trip=doc.getElementById('tripTrackingPanel');if(trip){panel.open=false;trip.open=true}b.click()}else location.assign('../trips/index.html');
  },guidanceSettings);
  let places={};try{places=parsePlaces(root.localStorage?.getItem(SAVED_KEY))}catch{}
  const shortcuts=doc.createElement('div');shortcuts.className='tabloh-nav-places';
  const managePlaces=doc.createElement('div');managePlaces.className='tabloh-nav-tools tabloh-settings-actions';
  function changePlace(key,point){
   const next={...places};if(point)next[key]=[...point];else delete next[key];
   try{root.localStorage.setItem(SAVED_KEY,JSON.stringify(next));places=next;renderPlaces()}
   catch{status.textContent=say('تعذر حفظ المكان على الجهاز.','Could not save this place on the device.')}
  }
  function renderPlaces(){
   shortcuts.replaceChildren();managePlaces.replaceChildren();
   for(const [key,label] of [['home',say('البيت','Home')],['work',say('الشغل','Work')]]){
    if(places[key])button(label,()=>{
     if(!safe()||!enable())return;const point=places[key];select(point,'');map.setView([point[1],point[0]],15);
     status.textContent=say('اتحدد المكان المحفوظ. اعرض المسار لما تكون جاهز.','Saved place selected. Preview when ready.');
    },shortcuts);
    const save=button(say('حفظ الوجهة كـ ','Save destination as ')+label,()=>{
     if(!safe()||!destination)return;
     if(places[key]&&!root.confirm(say('تستبدل المكان المحفوظ؟','Replace the saved place?')))return;
     changePlace(key,destination);
    },managePlaces);save.disabled=!destination;
    if(places[key])button(say('حذف ','Remove ')+label,()=>{
     if(safe()&&root.confirm(say('تحذف المكان المحفوظ؟','Remove the saved place?')))changePlace(key,null);
    },managePlaces);
   }
   shortcuts.hidden=!shortcuts.childElementCount;
  }
  let lastMapTrigger=null;
  function closeBigMap(){
   dismissVoice();
   if(areaPick){areaPick=null;setText(status,'');refreshTripOffer();}
   pinTarget='destination';returnToQuick=false;editingDestination=false;originChoices.hidden=true;
   setRouteChoicesOpen(false);
   panel.classList.remove('tabloh-map-expanded','tabloh-map-show-options','tabloh-map-consent-only');panel.open=false;
   cancelLocationWait();syncMapVisibility();mountTrial();
   lastMapTrigger?.focus?.({preventScroll:true});
  }
  const back=button(say('رجوع','Back'),closeBigMap,mapTools);
  back.title=say('تصغير الخريطة والعودة إلى الكارت','Collapse map and return to card');
  back.setAttribute('aria-label',back.title);
  back.className='tabloh-map-back';iconAction(back,'<path d="M5 5v6h6m8 8v-6h-6M5 11l6-6m8 8-6 6"/>',back.title);
  let favorites=[];try{favorites=parseFavorites(root.localStorage?.getItem(FAV_KEY))}catch{}
  const picker=doc.createElement('section');picker.className='tabloh-nav-picker';
  const heading=doc.createElement('h3');heading.textContent=say('حدد وجهتك','Choose destination');
  const searchExtras=doc.createElement('div');searchExtras.className='tabloh-picker-extra';searchExtras.id='tablohPickerExtra';
  const moreSearch=button(say('خيارات البحث والأماكن','Search options and places'),()=>{
   if(!safe()||guiding)return;
   setSearchExtras(picker.dataset.searchExtras!=='open');resizeMap();
  },searchActions);
  moreSearch.className='tabloh-picker-more';moreSearch.setAttribute('aria-controls',searchExtras.id);
  iconAction(moreSearch,'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>');
  function setSearchExtras(show){
   picker.dataset.searchExtras=show?'open':'closed';moreSearch.setAttribute('aria-expanded',String(show));
  }
  setSearchExtras(false);
  const favoriteTitle=doc.createElement('h4');favoriteTitle.textContent=say('المفضلة','Favorites');
  const favoriteRows=doc.createElement('div');favoriteRows.className='tabloh-nav-places';
  const favoriteEdit=doc.createElement('div');favoriteEdit.className='tabloh-nav-tools';favoriteEdit.hidden=true;
  const favoriteName=doc.createElement('input');favoriteName.type='text';favoriteName.maxLength=64;favoriteName.placeholder=say('اسم المكان','Place name');
  favoriteName.setAttribute('aria-label',favoriteName.placeholder);favoriteEdit.append(favoriteName);
  const favoriteSave=button(say('حفظ','Save'),()=>{
   const name=cleanName(favoriteName.value);if(!safe()||!destination||!name)return;
   const index=favorites.findIndex(f=>f.name.toLowerCase()===name.toLowerCase());
   if(index<0&&favorites.length>=MAX_FAVORITES){status.textContent=say('المفضلة ممتلئة. احذف مكانًا أولًا.','Favorites are full. Remove a place first.');return}
   if(index>=0&&!root.confirm(say('تستبدل المكان المحفوظ بنفس الاسم؟','Replace the saved place with this name?')))return;
   const next=[...favorites],record={name,point:[...destination]};if(index>=0)next[index]=record;else next.push(record);
   if(writeFavorites(next)){favoriteEdit.hidden=true;favoriteAdd.focus?.();status.textContent=say('تم حفظ المكان على الجهاز.','Place saved on this device.')}
  },favoriteEdit);
  favoriteName.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();favoriteSave.click?.()}});
  button(say('إلغاء','Cancel'),()=>{favoriteEdit.hidden=true;favoriteAdd.focus?.()},favoriteEdit);
  const favoriteAdd=button(say('احفظ الوجهة','Save place'),()=>{
   if(!safe()||!destination)return;
   favoriteName.value=selectedText.includes(',')&&!Number.isNaN(Number(selectedText.split(',')[0]))?'':cleanName(selectedText);
   favoriteEdit.hidden=false;favoriteName.focus?.();
  },doc.createDocumentFragment?.()||doc.createElement('div'));
  favoriteAdd.disabled=true;favoriteAdd.setAttribute('aria-label',say('حفظ الوجهة في المفضلة','Save destination to favorites'));
  function writeFavorites(next){
   try{root.localStorage.setItem(FAV_KEY,JSON.stringify(next));favorites=next;renderFavorites();return true}
   catch{status.textContent=say('تعذر حفظ المفضلة على الجهاز.','Could not save favorites on this device.');return false}
  }
  function chooseSaved(point,name){if(!safe()||!enable({center:[point[1],point[0]],zoom:15}))return;select(point,name);map.setView([point[1],point[0]],15)}
  function renderFavorites(){
   favoriteRows.replaceChildren();
   for(const place of favorites){
    const row=doc.createElement('span');row.className='tabloh-nav-favorite';
    button(place.name,()=>chooseSaved(place.point,place.name),row);
    const remove=button('×',()=>{if(safe()&&root.confirm(say('تحذف المكان من المفضلة؟','Remove this favorite?'))&&writeFavorites(favorites.filter(f=>f!==place)))favoriteAdd.focus?.()},row);
    remove.setAttribute('aria-label',say('حذف ','Remove ')+place.name);favoriteRows.append(row);
   }
   favoriteTitle.hidden=favoriteRows.hidden=!favorites.length;
  }
  const recentFold=doc.createElement('details');recentFold.className='tabloh-nav-nearby tabloh-nav-recent';recentFold.hidden=true;
  const recentTitle=doc.createElement('summary');recentTitle.textContent=say('آخر الوجهات','Recent destinations');
  const recentRows=doc.createElement('div');recentRows.className='tabloh-nav-places';
  const clearRecents=button(say('امسح آخر الوجهات','Clear recent destinations'),()=>{
   if(!safe()||!root.confirm(say('تمسح آخر الوجهات من الجهاز؟','Clear recent destinations from this device?')))return;
   writeRecents([]);
  },recentFold);
  recentFold.prepend(recentTitle,recentRows);
  let recents=[];try{recents=parseRecents(root.localStorage?.getItem(RECENTS_KEY))}catch{}
  function renderRecents(){
   recentRows.replaceChildren();
   for(const place of recents)button(place.name,()=>{
    if(!safe()||guiding||!enable({center:[place.point[1],place.point[0]],zoom:15}))return;
    recentFold.open=false;selectPlanPoint(place.point,place.name);map.setView([place.point[1],place.point[0]],15);
   },recentRows);
   recentFold.hidden=!recents.length;
  }
  function writeRecents(rows){
   recents=rows;
   try{
    if(rows.length)root.localStorage?.setItem(RECENTS_KEY,JSON.stringify(rows));
    else root.localStorage?.removeItem(RECENTS_KEY);
   }catch{}
   renderRecents();
  }
  function rememberRecent(point,name){
   // Record user-confirmed destinations only: not queries, start points, GPS
   // fixes, canceled previews, or contract/analytics data.
   if(!validPoint(point))return;
   const stored=JSON.stringify([{point:[...point],name,at:Date.now()},...recents]);
   writeRecents(parseRecents(stored));
  }
  renderRecents();
  const nearTitle=doc.createElement('summary');nearTitle.textContent=say('أماكن قريبة','Nearby places');
  const nearButtons=doc.createElement('div');nearButtons.className='tabloh-nav-tools tabloh-nav-near-grid';
  const nearStatus=doc.createElement('p');nearStatus.setAttribute('role','status');nearStatus.className='tabloh-nav-near-status';
  const nearResults=doc.createElement('div');nearResults.className='tabloh-nav-results';
  let nearController=null,lastNear=0,pendingNear=null;
  function resetNearby(){if(pendingNear)cancelLocationWait();nearController?.abort();nearController=null;pendingNear=null;nearResults.replaceChildren();nearStatus.textContent=''}
  function nearby(key){
   if(!safe()||!panel.open)return;
   if(offlineMode||savedRouteOnly){nearStatus.textContent=say('الأماكن القريبة تحتاج إنترنت.','Nearby places require internet.');return}
   if(!enable())return;
   resetNearby();
   if(isFresh()){void searchNearby(key);return}
   pendingNear=key;nearStatus.textContent=say('في انتظار موقع حديث للبحث القريب…','Waiting for a fresh fix for nearby search…');
   void requestLocation();
  }
  async function searchNearby(key){
   if(!safe()||doc.hidden||!panel.open||offlineMode||savedRouteOnly||!isFresh())return;
   if(lastNear&&Date.now()-lastNear<1500){nearStatus.textContent=say('استنَ لحظة وحاول تاني.','Wait a moment and try again.');return}
   const origin=[...position],url=nearbyUrl(key,origin);if(!url)return;
   const controller=new AbortController();nearController=controller;lastNear=Date.now();
   nearStatus.textContent=say('بنبحث عن أماكن قريبة…','Searching for nearby places…');
   try{
    const data=await fetchJSON(url,controller);
    if(controller!==nearController||!safe()||doc.hidden||!panel.open||!isFresh()||core.meters(origin,position)>300)return;
    const results=nearbyPlaces(data,key,origin,core.meters);
    for(const place of results){
     const name=place.name||say(categories[key][1],categories[key][2]);
     button(name+' · '+fmtDistance(place.distance),()=>chooseSaved(place.point,name),nearResults);
    }
    nearStatus.textContent=results.length?say('مسافة تقريبية بخط مستقيم • OpenStreetMap','Approximate straight-line distance • OpenStreetMap'):say('مفيش نتائج قريبة مؤكدة في بيانات الخريطة.','No confirmed nearby results in map data.');
   }catch{if(controller===nearController)nearStatus.textContent=say('البحث القريب غير متاح. جرّب تاني أو ابحث بالاسم.','Nearby search unavailable. Retry or search by name.')}
   finally{if(nearController===controller){nearController=null;if(nearStatus.textContent===say('بنبحث عن أماكن قريبة…','Searching for nearby places…'))nearStatus.textContent=say('لم تعد قراءة الموقع صالحة للبحث. حاول تاني.','Location is no longer suitable. Try again.')}}
  }
  for(const [key,[,ar,enLabel]] of Object.entries(categories))button(say(ar,enLabel),()=>nearby(key),nearButtons);
  const openPicker=button(say('حدد وجهتك','Choose destination'),()=>{
   if(!safe()||guiding)return;
   const show=panel.classList.toggle('tabloh-map-show-options');
   openPicker.setAttribute('aria-expanded',String(show));
   if(show){setRouteChoicesOpen(false);showPlanSearch('destination')}else restoreDestinationField();
   if(!show)openPicker.focus?.({preventScroll:true});
   resizeMap();
  },mapTools);openPicker.className='tabloh-map-destination';openPicker.setAttribute('aria-expanded','false');iconAction(openPicker,'<circle cx="10" cy="10" r="5.5"/><path d="m14 14 5 5"/>');
  const routeChoiceToggle=button(say('الطرق','Routes'),()=>{if(!safe()||(!guiding&&routeChoices.length<2))return;setRouteChoicesOpen(!routeChoicesOpen);if(guiding&&routeChoicesOpen)void refreshLiveRoutes()},mapTools);
  routeChoiceToggle.className='tabloh-map-route-choices';routeChoiceToggle.hidden=true;routeChoiceToggle.setAttribute('aria-expanded','false');routeChoiceToggle.setAttribute('aria-controls','tabloh-route-choices');
  iconAction(routeChoiceToggle,'<path d="M4 19h3c6 0 4-14 10-14h3M4 19h3c4 0 4-7 8-7h5M17 2l3 3-3 3M17 9l3 3-3 3"/>');
  const availableRouteAction=()=>[stopButton,start,retry,calculate].find(x=>!x.hidden&&!x.disabled);
  const quick=button('',()=>availableRouteAction()?.click(),mapTools);
  quick.hidden=true;quick.className='tabloh-map-route-action';
  function refreshQuick(){
   const active=availableRouteAction();
   quick.hidden=!active;quick.textContent=active?.textContent||'';
  }
  if(root.MutationObserver)new root.MutationObserver(refreshQuick).observe(controls,{subtree:true,attributes:true,attributeFilter:['hidden','disabled']});
  let resizeHandle=null,previewFitPending=false,fullMapVisible=false,publishedVisibility='',latestHeading=null,visibleTurn=null;
  const mapIsVisible=()=>!!map&&panel.open!==false&&!mapBox.hidden&&!doc.hidden;
  const vectorVisibility=()=>smallVectorReady||nativeMap?.active()===true;
  function announceMapVisibility(){
   const key=String(fullMapVisible)+':'+String(vectorVisibility());
   if(key===publishedVisibility)return;
   publishedVisibility=key;
   doc.dispatchEvent(new CustomEvent('tabloh-navigation-map-visibility',{detail:{full:fullMapVisible,vector:vectorVisibility()}}));
  }
  function cancelResize(){
   if(resizeHandle===null)return;
   if(root.cancelAnimationFrame)root.cancelAnimationFrame(resizeHandle);else clearTimeout(resizeHandle);
   resizeHandle=null;
  }
  function resizeMap(){
   if((!nativeMap&&!mapIsVisible())||resizeHandle!==null)return;
   const schedule=root.requestAnimationFrame?.bind(root)||setTimeout;
   resizeHandle=schedule(()=>{
    resizeHandle=null;
    if(nativeMap){
     measurePlan();nativeMap.layout();
     if(previewFitPending&&mapIsVisible()){previewFitPending=false;nativeMap.fitRoute();}
     return;
    }
    if(!mapIsVisible()||!(root.TablohMapTiles?.sized(mapBox)??true))return;
    map.invalidateSize({pan:offlineMode,animate:false,debounceMoveend:true});attachTiles();measurePlan();
    if(previewFitPending&&routeLayer){
     const size=map.getSize?.();
     if(size&&(size.x<40||size.y<40))return;
     previewFitPending=false;fitLeafletPreview();
    }
   });
  }
  function attachTiles(){
   if(!mapIsVisible()||offlineMode||savedRouteOnly||autoRegion||!tiles)return;
   if(root.TablohMapTiles&&!root.TablohMapTiles.sized(mapBox))return;
   tileWatch?.setVisible(true);
   if(!map.hasLayer?.(tiles))tiles.addTo(map);
  }
  function syncMapVisibility(){
   const visible=mapIsVisible();
   if(visible===fullMapVisible){if(visible||nativeMap)resizeMap();return}
   fullMapVisible=visible;
   if(!visible){
    autoZoomPending=false;cancelMapFollow();mapPointers.clear();nativeMapTouch=false;
    nativeMap?.hide();cancelResize();cancelMotion();compass?.setSuspended(true);map?.stop?.();tileWatch?.setVisible(false);
    turnMarker.clear();announceMapVisibility();if(nativeMap)resizeMap();return;
   }
   removeSmallVector();announceMapVisibility();
   resizeMap();
   compass?.setSuspended(false);scheduleMapFollow();
   if(!nativeMap)refreshMapOverlays();
   syncRoutePaint();
   const fix=freshMapFix();
   if(fix)paintFix(latestHeading,0,null,fix.point);
   else if(nativeMap&&lastKnown)nativeMap.vehicle(lastKnown,true);
   else if(positionMarker&&lastKnown){
    markerPoint=lastKnown;positionMarker.setLatLng([lastKnown[1],lastKnown[0]]);
    mapBox.classList.add('tabloh-map-stale');
   }
  }
  // The opt-in MapLibre experiment owns the compact card when visible.
  let smallVector=null,smallVectorReady=false,trial=false,latestTrialFix=null,latestTrialRoute=null;
  const navBoxSize=root.ResizeObserver?new root.ResizeObserver(resizeMap):null;
  const compactLayoutAllowed=()=>doc.body.dataset.proMapVisible!=='false'&&!doc.body.dataset.proHomeLayout;
  doc.addEventListener('tabloh-pro-layout-changed',resizeMap);
  doc.addEventListener('tabloh-pro-home-layout-changed',resizeMap);
  navBoxSize?.observe(mapBox);navBoxSize?.observe(planBar);navBoxSize?.observe(mapTools);navBoxSize?.observe(picker);
  const engine=root.TablohMapLibreTrial;
  const eligible=doc.body.dataset.runtime==='drive'&&!!engine&&root.Capacitor?.getPlatform?.()!=='android';
  const trialStatus=doc.createElement('small');trialStatus.className='tabloh-vector-status';trialStatus.setAttribute('role','status');
  const trialButton=eligible?button(say('تجربة MapLibre في الكارت','Try MapLibre on the card'),toggleTrial,settingsTools):null;
  if(trialButton){trialButton.setAttribute('aria-pressed','false');settingsTools.append(trialStatus)}
  const cockpitPalette=()=>doc.body.dataset.runtime==='drive'?(['circuit','obsidian','silver-light','titanium-metal'].includes(doc.body.dataset.p7Theme)?doc.body.dataset.p7Theme:doc.body.dataset.cockpitTheme||''):'';
  const routeTint=()=>cockpitPalette()==='circuit'?'#ff8a24':cockpitPalette()==='titanium-metal'?(doc.body.dataset.p7Mode==='light'?'#654d7d':'#e1c3eb'):cockpitPalette()==='silver-light'?(doc.body.dataset.p7Mode==='light'?'#2d638d':'#91cdf6'):cockpitPalette()==='obsidian'?(doc.body.dataset.p7Mode==='light'?'#933b20':'#f1ba90'):cockpitPalette()==='night-gt'?'#28c9e9':'#135fcd';
  const completedRouteTint='#798995';
  const alternateRouteTint='#538ee0';
  const trialTheme=()=>['circuit','obsidian','silver-light','titanium-metal'].includes(cockpitPalette())?(doc.body.dataset.p7Mode==='light'?'liberty':'dark'):cockpitPalette()==='night-gt'?'dark':cockpitPalette()==='day-sport'?'liberty':
   doc.documentElement.dataset.theme==='light'||doc.body.dataset.theme==='light'||root.matchMedia?.('(prefers-color-scheme: light)')?.matches?'liberty':'dark';
  doc.addEventListener('tabloh-cockpit-theme-changed',()=>{
   const color=routeTint();
   routeLayer?.setStyle?.({color:guiding&&paintedRouteIndex>0?completedRouteTint:color});remainingLayer?.setStyle?.({color});routeTipLayer?.setStyle?.({color});resizeMap();
  });
  const capMapPreview=root.Capacitor;
  if(capMapPreview?.getPlatform?.()==='android'&&capMapPreview.isPluginAvailable?.('TablohNavigation')){
   let launchingNativePreview=false;
   const previewControl=button(say('معاينة MapLibre (عرض فقط)','MapLibre preview (view only)'),async()=>{
    if(!safe()||guiding||launchingNativePreview||map?.layout)return;
    if(offlineMode||root.navigator.onLine===false){
     status.textContent=say('عرض أندرويد التجريبي يحتاج الإنترنت.','The experimental Android map requires internet.');return;
    }
    if(!root.confirm(say('معاينة للخريطة فقط، بدون توجيه حي. يستقبل OpenFreeMap طلبات عرض المنطقة.','Map preview only, without live guidance. OpenFreeMap receives tile requests for the viewed area.')))return;
    if(!safe()||guiding||!enable())return;
    const center=map.getCenter(), zoom=map.getZoom();
    launchingNativePreview=true;
    try{
     const plugin=root.TablohDriveNative?.plugin('TablohNavigation')||capMapPreview.registerPlugin('TablohNavigation');
     await plugin.openNativeMapPreview({lat:Math.min(85.051129,Math.max(-85.051129,center.lat)),
      lon:((center.lng+180)%360+360)%360-180,zoom:Math.min(19,Math.max(2,zoom)),dark:trialTheme()==='dark'});
    }catch{status.textContent=say('تعذر فتح العرض التجريبي. الخريطة الحالية لسه متاحة.','Could not open the preview. The current map is still available.');}
    finally{launchingNativePreview=false}
   },settingsTools);
   if(previewControl?.dataset)previewControl.dataset.nativePreview='';
  }
  function showTrial(message=''){if(trialButton){trialButton.setAttribute('aria-pressed',String(trial));setText(trialStatus,message)}}
  const supportsNativeRenderer=capMapPreview?.getPlatform?.()==='android'&&capMapPreview.isPluginAvailable?.('TablohNavigation');
  const rendererKey='tabloh-driving-map-renderer-v1';
  const mapStyleKey='tabloh-driving-maplibre-style-v1';
  const mapStyles={auto:say('حسب مظهر التطبيق','Match app appearance'),positron:'Positron',bright:'Bright',liberty:'Liberty',dark:'Dark',fiord:'Fiord'};
  let preferredMapStyle='auto';
  try{const saved=root.localStorage?.getItem(mapStyleKey);if(Object.hasOwn(mapStyles,saved))preferredMapStyle=saved}catch{}
  const defaultRenderer='leaflet'; // Verify recovery on Android before changing the default.
  let preferredRenderer=defaultRenderer;
  try{
   const saved=root.localStorage?.getItem(rendererKey);
   if(saved==='leaflet'||saved==='maplibre'&&supportsNativeRenderer)preferredRenderer=saved;
  }catch{}
  let nativeMap=null,nativeSelected=false,refreshRendererChoice,liveCard=false,leafletMapEvents=null,mapPerspective='flat';
  function showLiveCard(on){
   if(!safe()||doc.body.dataset.runtime!=='drive')return;
   if(on&&savedRouteOnly&&!nativeSelected)return;
   if(on&&!savedRouteOnly&&!allowOnline())return;
   // The eye is exclusively a card display control. A legacy directions
   // panel left open by a launcher action must not claim the renderer.
   if(panel.open&&!panel.classList.contains('tabloh-map-expanded'))panel.open=false;
   if(on&&supportsNativeRenderer&&preferredRenderer==='maplibre'&&!enabled&&!enable())return;
   liveCard=on;
   root.TablohCockpitV4?.setDriveLive(liveCard&&!nativeSelected&&!savedRouteOnly);
   doc.dispatchEvent(new CustomEvent('tabloh-drive-live-card-state',{detail:liveCard}));
   if(nativeMap&&liveCard){
    const fix=freshMapFix();
    if(fix)nativeMap.catchUpCompact(fix.point,latestHeading,0);
    else if(lastKnown){nativeMap.setView([lastKnown[1],lastKnown[0]],mapZoom);nativeMap.vehicle(lastKnown,true);}
    else void ensureLocation(true);
   }
   resizeMap();
  }
  doc.addEventListener('tabloh-drive-live-card-toggle',()=>showLiveCard(!liveCard));
  function addMarkerChoice(){
   const group=doc.createElement('div');group.className='tabloh-settings-actions tabloh-marker-options';
   group.setAttribute('role','group');group.setAttribute('aria-label',say('شكل مؤشر الحركة','Vehicle marker'));
   const options=[];
   for(const [key,label] of [['disc',say('دايرة بسهم','Circle arrow')],['arrow',say('سهم','Arrow')],['car',say('عربية رياضية','Sport car')],['bike',say('موتوسيكل رياضي','Sport bike')],['horizon','Horizon · Leaflet']]){
    const b=button(label,()=>{
     if(!safe())return;
     chosenMarker=key;try{root.localStorage?.setItem(markerPref,key)}catch{}
     for(const [name,control] of options)control.setAttribute('aria-pressed',String(name===key));
     if(positionMarker?.setIcon){positionMarker.setIcon(vehicleIcon(L));paintVehicle(positionMarker,map,latestHeading)}
     nativeMap?.refreshMarker();
     doc.dispatchEvent(new CustomEvent('tabloh-drive-marker-changed'));
    },group);
    const sample=doc.createElement('span');sample.innerHTML=markerSvg(key);b.prepend(sample);
    b.setAttribute('aria-pressed',String(key===chosenMarker));
    options.push([key,b]);
   }
   mapSettings.append(group);
  }
  function addRendererChoice(parent){
   if(!supportsNativeRenderer)return;
   const choices=doc.createElement('div');choices.className='tabloh-nav-tools tabloh-settings-actions';
   choices.setAttribute('role','group');choices.setAttribute('aria-label',say('عارض خريطة الملاحة','Navigation map renderer'));
   const labels={
    leaflet:say('Leaflet (صور جاهزة)','Leaflet (raster tiles)'),
    maplibre:say('MapLibre (رسم مباشر)','MapLibre (vector rendering)')
   };
   const hint=doc.createElement('small');hint.setAttribute('role','status');
   function choose(value){
    if(!safe()||value===preferredRenderer)return;
    if(guiding||requesting){
     hint.textContent=say('التبديل متاح بعد انتهاء حساب المسار أو إيقاف التوجيه.','Switch after calculating the route or stopping guidance.');
     return;
    }
    try{root.localStorage.setItem(rendererKey,value)}catch{
     hint.textContent=say('تعذر حفظ الاختيار.','Could not save the selection.');return;
    }
    preferredRenderer=value;
    if(map)switchRenderer();
    refreshRendererChoice();
   }
   const leafletChoice=button(labels.leaflet,()=>choose('leaflet'),choices);
   const maplibreChoice=button(labels.maplibre,()=>choose('maplibre'),choices);
   refreshRendererChoice=()=>{
    leafletChoice.setAttribute('aria-pressed',String(preferredRenderer==='leaflet'));
    maplibreChoice.setAttribute('aria-pressed',String(preferredRenderer==='maplibre'));
    hint.textContent=(map?say('العارض الحالي: ','Current renderer: '):say('العارض المختار: ','Selected renderer: '))+
     labels[map?(nativeSelected?'maplibre':'leaflet'):preferredRenderer];
   };
   const refreshChoice=refreshRendererChoice;
   const styleOptions=doc.createElement('label');
   styleOptions.className='tabloh-nav-tools';
   const styleLabel=doc.createElement('span');styleLabel.textContent=say('شكل خريطة MapLibre','MapLibre map style');styleOptions.append(styleLabel);
   const stylePicker=doc.createElement('select');
   for(const [value,label] of Object.entries(mapStyles)){
    const option=doc.createElement('option');option.value=value;option.textContent=label;stylePicker.append(option);
   }
   stylePicker.addEventListener('change',()=>{
    const value=stylePicker.value;
    if(!safe()||!Object.hasOwn(mapStyles,value)){stylePicker.value=preferredMapStyle;return}
    try{root.localStorage.setItem(mapStyleKey,value)}catch{
     stylePicker.value=preferredMapStyle;hint.textContent=say('تعذر حفظ الاختيار.','Could not save the selection.');return;
    }
    preferredMapStyle=value;resizeMap();
   });
   styleOptions.append(stylePicker);choices.append(styleOptions);
   refreshRendererChoice=()=>{refreshChoice();styleOptions.hidden=preferredRenderer!=='maplibre';stylePicker.value=preferredMapStyle};
   choices.append(hint);parent.prepend(choices);refreshRendererChoice();
   settingsDialog.addEventListener('tabloh-nav-settings-opened',refreshRendererChoice);
  }
  function showNativeMap(view){
   const plugin=root.TablohDriveNative?.plugin('TablohNavigation')||capMapPreview.registerPlugin('TablohNavigation');
   let center=view?.center||[30.0444,31.2357],zoom=view?.zoom||11,bearing=0,tilt=mapPerspective==='flat'?0:52,headingUp=false;
   let perspectiveMode=mapPerspective;
   let layoutKey='',visible=false,disposed=false,routePoints=[],remainingIndex=0,alternativesData=null,vehiclePoint=null,stale=false;
   let pendingBounds=null,roads=[],visibleRoads=null;
   const subscriptions=[],cameraCourse=root.TablohMapHeading?.courseLatch();
   function send(operation,data={}){
    if(disposed&&operation!=='dispose')return;
    return plugin.updateMap({operation,...data}).catch(error=>{
     if(disposed)return;
     if(error?.code==='map-inactive'){layoutKey='';return;} // mapResume retries when the cockpit is ready.
     status.textContent=say('تعذر عرض خريطة أندرويد. اقفل شاشة القيادة وافتحها للمحاولة من جديد.','Android map unavailable. Reopen the driving screen to try again.');
     dispose();
    });
   }
   function point(coords){return coords?{lat:coords[1],lon:coords[0]}:null}
   function vehicleFix(){return vehiclePoint?{...point(vehiclePoint),heading:latestHeading,marker:chosenMarker==='horizon'?'arrow':chosenMarker}:null;}
   function move(animate=false){
    if(visible)void send('camera',{lat:center[0],lon:center[1],zoom,bearing,tilt,animate});
   }
   function fit(points){
    if(!points.length)return;
    const [lon,lat]=points[0];
    const bounds={west:lon,east:lon,south:lat,north:lat};
    for(const [x,y] of points){
     bounds.west=Math.min(bounds.west,x);bounds.east=Math.max(bounds.east,x);
     bounds.south=Math.min(bounds.south,y);bounds.north=Math.max(bounds.north,y);
    }
    center=[(bounds.south+bounds.north)/2,(bounds.west+bounds.east)/2];
    if(visible)void send('fit',bounds);
    else pendingBounds=bounds;
   }
   function hide(){
    if(!visible)return;
    visible=false;layoutKey='';void send('hide');
   }
   function dispose(){
    if(disposed)return;
    disposed=true;visible=false;
    announceMapVisibility();
    for(const pending of subscriptions)void pending.then(handle=>handle.remove()).catch(()=>{});
    nativeObserver.disconnect();
    cardSizeObserver?.disconnect();
    overlayObserver.disconnect();
    root.removeEventListener('pagehide',dispose);
    root.removeEventListener('tabloh-cockpit-leaving',dispose);
    root.removeEventListener('scroll',resizeMap,true);
    root.removeEventListener('resize',resizeMap);
    root.visualViewport?.removeEventListener('resize',resizeMap);
    root.visualViewport?.removeEventListener('scroll',resizeMap);
    compassMode.remove();
    perspective.remove();
    void send('dispose');
   }
   // Android renders this surface above the WebView, outside CSS stacking.
   // Suppress it for every HTML overlay, including the compact map behind menus.
   const nativeOverlaySelector='dialog[open],details.runtime-menu[open],#cockpit > details[open],.sheet-shade,.notification-layer,#portraitTripVehicles:not([hidden]),#tablohQuickNav:not([hidden]),#parked-video-panel:not([hidden])';
   function nativeMapOccluded(){
    if(doc.body.hasAttribute('data-theme-board-editing'))return true;
    return [...doc.querySelectorAll(nativeOverlaySelector)].some(node=>{
     if(node===panel||panel.contains(node))return node.tagName==='DIALOG';
     if(node.hidden||!node.getClientRects().length)return false;
     const style=root.getComputedStyle(node);
     return style.display!=='none'&&style.visibility!=='hidden'&&style.visibility!=='collapse';
    });
   }
   const compactActions={
    live:'[data-nav-live-toggle]',settings:'[data-nav-settings]',search:'[data-choose-destination]',
    expand:'[data-nav-expand-map],[data-auto-action="navigation"]',cockpit:'.on-road-settings',end:'.drive-map-end-trip'
   };
   function compactControls(toolbar,rect){
    if(!toolbar?.querySelectorAll)return [];
    const buttons=[...toolbar.querySelectorAll('button')].filter(node=>!node.hidden&&node.getClientRects().length&&root.getComputedStyle(node).visibility==='visible');
    const controls=[];
    for(const node of buttons){
     const key=Object.keys(compactActions).find(id=>node.matches(compactActions[id]));
     const b=node.getBoundingClientRect();
     if(b.bottom<=rect.top||b.top>=rect.bottom||b.right<=rect.left||b.left>=rect.right)continue;
     if(!key||b.left<rect.left-1||b.right>rect.right+1||b.top<rect.top-1||b.bottom>rect.bottom+1)return [];
     controls.push({key,label:node.getAttribute('aria-label')||node.title||node.textContent.trim()||say('إعدادات القيادة','Driving settings'),
      enabled:!node.disabled,left:b.left,top:b.top,right:b.right,bottom:b.bottom});
    }
    return controls;
   }
   function layout(){
    if(settingsDialog.open||nativeMapOccluded()){hide();return}
    if(disposed||doc.hidden||standby||!['drive','autohome'].includes(doc.body.dataset.runtime)){hide();return;}
    const compact=!mapIsVisible();
    const slot=compact&&liveCard&&!panel.open&&compactLayoutAllowed()?doc.querySelector('.precision-ui .nav-compass'):compact?null:mapBox;
    const drive=doc.body.dataset.runtime==='drive';
    const expanded=!!(panel.open&&panel.classList.contains('tabloh-map-expanded'));
    const stageBounds=compact?slot?.closest('.auto-stage'):drive&&!expanded?doc.querySelector('#cockpit > .auto-stage'):null;
    const deck=drive?stageBounds?.dataset.deck:null;
    if(!slot||!slot.getClientRects().length||(deck&&deck!=='navigation')||
      slot.closest('[hidden],[data-deck-off],[data-pro-suppressed]')||
      root.getComputedStyle(slot).visibility!=='visible'){hide();return;}
    let r=slot.getBoundingClientRect();const clip=compact?r:panel.getBoundingClientRect();
    const card=compact?slot.closest('.auto-nav'):null;
    const cardBounds=card?.getBoundingClientRect(), cardStyle=card&&root.getComputedStyle(card);
    const px=value=>value?.endsWith('px')?(Number.parseFloat(value)||0):0;
    const interior=cardBounds&&{
     left:cardBounds.left+px(cardStyle.borderLeftWidth),right:cardBounds.right-px(cardStyle.borderRightWidth),
     top:cardBounds.top+px(cardStyle.borderTopWidth),bottom:cardBounds.bottom-px(cardStyle.borderBottomWidth)
    };
    const cornerRadius=cardStyle?Math.max(0,Math.min(...['borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius']
     .map(key=>px(cardStyle[key]))) - Math.max(...['borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth'].map(key=>px(cardStyle[key])))):0;
    let cardControls=[];
    if(compact){
     const toolbar=card?.querySelector('.navigation-tools');
     const instruction=slot.querySelector('.drive-next-turn')?.getBoundingClientRect();
     const endTrip=slot.querySelector('.drive-map-end-trip')?.getBoundingClientRect();
     // MapLibre is above the WebView. Reserve the actual HTML hit targets and
     // turn instruction; they must stay reachable when toggling the eye off.
     const overlaps=b=>b&&b.width>0&&b.height>0&&b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top;
     const toolbarRect=toolbar?.getBoundingClientRect();
     cardControls=compactControls(toolbar,r);
     const top=!cardControls.length&&overlaps(toolbarRect)?toolbarRect.bottom+4:r.top;
     const bottom=overlaps(endTrip)?endTrip.top-4:r.bottom;
     // Some layouts position the cue above the route, others below it.
     // Keep the larger contiguous part of the native map clear of both.
     r={left:r.left,right:r.right,top,bottom};
     if(overlaps(instruction)){
      const above=instruction.top-4-top,below=bottom-instruction.bottom-4;
      if(above>=below)r.bottom=instruction.top-4;
      else r.top=instruction.bottom+4;
     }
    }
    if(!compact&&panel.classList.contains('tabloh-map-show-options')){
     const bounds=picker.getBoundingClientRect();
     if(bounds.width>0&&bounds.height>0&&bounds.bottom>r.top&&bounds.top<r.bottom){
      const leftGap=Math.max(0,bounds.left-r.left),rightGap=Math.max(0,r.right-bounds.right),topGap=Math.max(0,bounds.top-r.top),bottomGap=Math.max(0,r.bottom-bounds.bottom);
      const width=r.right-r.left,height=r.bottom-r.top;
      const best=Math.max(leftGap*height,rightGap*height,topGap*width,bottomGap*width);
      if(best===rightGap*height)r={left:Math.max(r.left,bounds.right+4),right:r.right,top:r.top,bottom:r.bottom};
      else if(best===leftGap*height)r={left:r.left,right:Math.min(r.right,bounds.left-4),top:r.top,bottom:r.bottom};
      else if(best===bottomGap*width)r={left:r.left,right:r.right,top:Math.max(r.top,bounds.bottom+4),bottom:r.bottom};
      else r={left:r.left,right:r.right,top:r.top,bottom:Math.min(r.bottom,bounds.top-4)};
     }
    }
    if(!compact&&!planBar.hidden&&panel.classList.contains('tabloh-map-expanded')){
     const ui=planBar.getBoundingClientRect();
     if(ui.width>0&&ui.height>0){
      if(root.innerWidth>=580&&root.innerWidth>root.innerHeight)r={left:r.left,top:r.top,right:Math.min(r.right,ui.left-5),bottom:r.bottom};
      else r={left:r.left,top:Math.max(r.top,ui.bottom+5),right:r.right,bottom:r.bottom};
     }
    }
    if(!compact&&routeChoicesOpen&&panel.classList.contains('tabloh-map-expanded')){
     const list=alternatives.getBoundingClientRect();
     if(list.width>0&&list.height>0)r={left:r.left,top:r.top,right:root.innerWidth>=580&&root.innerWidth>root.innerHeight?Math.min(r.right,list.left-6):r.right,bottom:root.innerWidth>=580&&root.innerWidth>root.innerHeight?r.bottom:Math.min(r.bottom,list.top-6)};
    }
    // Android's native MapView sits above the WebView; CSS clipping is not enough.
    const stageRect=stageBounds?.getBoundingClientRect();
    const navCard=interior;
    const header=compact||drive&&!expanded?doc.querySelector('#unifiedStatusBar')?.getBoundingClientRect():null;
    const rail=stageBounds?.querySelector('.deck-switch')?.getBoundingClientRect();
    const viewport=root.visualViewport;
    const data={compact,arabic:!en,geoapifyCredit:typeof route!=='undefined'&&route?.provider==='geoapify',
     left:Math.max(viewport?.offsetLeft||0,clip.left,r.left,stageRect?.left??-Infinity,navCard?.left??-Infinity),
     right:Math.min(Number.isFinite(viewport?.width)?(viewport.offsetLeft||0)+viewport.width:root.innerWidth,clip.right,r.right,stageRect?.right??Infinity,navCard?.right??Infinity),
     top:Math.max(viewport?.offsetTop||0,clip.top,r.top,stageRect?.top??-Infinity,navCard?.top??-Infinity,header?.height?header.bottom:0),
     bottom:Math.min(Number.isFinite(viewport?.height)?(viewport.offsetTop||0)+viewport.height:root.innerHeight,clip.bottom,r.bottom,stageRect?.bottom??Infinity,navCard?.bottom??Infinity,rail?.height?rail.top:Infinity),
     cornerRadius,viewportWidth:root.innerWidth,showBuildings:perspectiveMode==='buildings',onlineStyle:preferredMapStyle,dark:trialTheme()==='dark',cockpitPalette:cockpitPalette(),tripPackageId:(viewMapPack||displayedTripPack||automaticGovernorate)?.id||'',
     tripPackageProfile:(viewMapPack||displayedTripPack||automaticGovernorate)?.profile||'',mode:!!(viewMapPack||automaticGovernorate)||offlineMode||savedRouteOnly||(root.navigator.onLine===false&&(displayedTripPack||roads?.length))?'offline':trialTheme()==='dark'?'dark':'light'};
    data.cardControls=cardControls.filter(control=>control.left>=data.left-1&&control.right<=data.right+1&&control.top>=data.top-1&&control.bottom<=data.bottom+1);
    syncPerspective(data.mode==='offline');
    if(data.right-data.left<40||data.bottom-data.top<40){hide();return;}
    const key=JSON.stringify(data);
    if(key===layoutKey)return;
    const wasVisible=visible;
    visible=true;layoutKey=key;
    void send('layout',data);
    if(!wasVisible){
     if(pendingBounds){void send('fit',pendingBounds);pendingBounds=null;}
     else move();
     void send('draw',{route:routePoints,routeProgress:remainingIndex,alternatives:alternativesData,vehicle:vehicleFix(),destination:point(destination),origin:point(startPoint),stale});
    }
    const nextRoads=data.mode==='offline'?roads:null;
    if(nextRoads!==visibleRoads){visibleRoads=nextRoads;void send('draw',{roads:nextRoads});}
   }
   function listen(name,action){
    subscriptions.push(plugin.addListener(name,value=>{if(!disposed)action(value)}));
   }
   const nativeObserver=new root.MutationObserver(records=>{
    if(records.some(record=>record.attributeName==='data-runtime'))layout();else resizeMap();
   });
   nativeObserver.observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme']});
   nativeObserver.observe(doc.body,{attributes:true,attributeFilter:['data-theme','data-runtime']});
   const cardSizeObserver=typeof root.ResizeObserver==='function'?new root.ResizeObserver(resizeMap):null;
   if(cardSizeObserver){
    for(const node of doc.querySelectorAll('#cockpit > .auto-stage,.auto-nav,.auto-nav .nav-compass'))cardSizeObserver.observe(node);
   }
   // Observe open/close and dynamically mounted sheets. Hide synchronously in
   // the mutation callback so no animation frame can raise the map over a menu.
   const overlayNodes='.auto-nav,.nav-compass,dialog,details.runtime-menu,#cockpit > details,.sheet-shade,.notification-layer,#portraitTripVehicles,#tablohQuickNav,#parked-video-panel,.drive-next-turn,.drive-map-end-trip';
   const touchesOverlay=node=>node.nodeType===1&&(node.matches(overlayNodes)||!!node.querySelector(overlayNodes));
   const overlayObserver=new root.MutationObserver(records=>{
    if(records.some(record=>record.type==='attributes'&&['data-deck','data-deck-off','data-pro-suppressed','data-theme-board-editing'].includes(record.attributeName))){
     layout();return;
    }
    if(!records.some(record=>record.type==='attributes'?record.target.matches(overlayNodes):
     [...record.addedNodes,...record.removedNodes].some(touchesOverlay)))return;
    if(nativeMapOccluded())hide();else resizeMap();
   });
   overlayObserver.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden','class','style','data-deck','data-deck-off','data-pro-suppressed','data-theme-board-editing']});
   listen('mapChooseRoute',p=>{if(visible&&routeChoicesOpen&&p?.revision===routeChoiceRevision)chooseRoute(p.index)});
   listen('mapPick',p=>{if(visible&&safe()&&!routeChoicesOpen&&!guiding&&(doc.body.dataset.runtime!=='drive'||panel.open)&&!handleOfflineAreaPoint([p.lon,p.lat]))selectPlanPoint([p.lon,p.lat])});
   listen('mapGestureStart',p=>{if(p?.kind==='zoom')manualZoom=true;else exploreMap()});
   listen('mapTouch',p=>{
    nativeMapTouch=p?.down===true;
    if(nativeMapTouch)cancelMapFollow();else scheduleMapFollow(true);
   });
   listen('mapGesture',p=>{if(validPoint([p.lon,p.lat])){center=[p.lat,p.lon];zoom=p.zoom;rememberZoom(zoom);bearing=p.bearing;}scheduleMapFollow(true)});
   listen('mapCardAction',p=>{
    if(!visible||panel.open||nativeMapOccluded()||!liveCard||!Object.hasOwn(compactActions,p?.key))return;
    const control=doc.querySelector('.precision-ui .nav-compass')?.closest('.auto-nav')?.querySelector('.navigation-tools')?.querySelector(compactActions[p.key]);
    if(control&&!control.hidden&&!control.disabled&&control.getClientRects().length)control.click();
   });
   listen('mapRecenter',()=>{if(visible&&safe())void locate()});
   listen('mapResume',()=>{visible=false;layoutKey='';resizeMap();});
   root.addEventListener('scroll',resizeMap,true);
   root.addEventListener('resize',resizeMap);
   root.visualViewport?.addEventListener('resize',resizeMap);
   root.visualViewport?.addEventListener('scroll',resizeMap);
   root.addEventListener('pagehide',dispose,{once:true});
   root.addEventListener('tabloh-cockpit-leaving',dispose,{once:true});
   const compassMode=button(say('اتجاه السير','Heading up'),()=>{
    if(!safe()||guiding)return;
    headingUp=!headingUp;
    compassMode.setAttribute('aria-pressed',String(headingUp));
    if(!headingUp){bearing=0;move();}
    else if(Number.isFinite(latestHeading)){bearing=latestHeading;move(true);}
   },mapTools);
   compassMode.className='tabloh-map-heading-mode';
   iconAction(compassMode,'<path d="M12 3l7 17-7-4-7 4 7-17z"/>');
   compassMode.setAttribute('aria-pressed','false');
   const perspective=doc.createElement('select');
   perspective.className='tabloh-map-perspective';
   perspective.setAttribute('aria-label',say('منظور الخريطة','Map perspective'));
   for(const [value,label] of [
    ['flat',say('مسطّحة 2D','Flat 2D')],
    ['tilt',say('مائلة','Tilted')],
    ['buildings',say('مباني 3D','3D buildings')]
   ]){
    const option=doc.createElement('option');option.value=value;option.textContent=label;perspective.append(option);
   }
   function syncPerspective(offline){
    const option=perspective.options[2];
    option.disabled=offline;
    if(offline&&perspectiveMode==='buildings')perspectiveMode='tilt';
    perspective.value=perspectiveMode;
   }
   perspective.addEventListener('change',()=>{
    const selected=perspective.value;
    if(!safe()||!['flat','tilt','buildings'].includes(selected)||
       (selected==='buildings'&&perspective.options[2].disabled)){
     perspective.value=perspectiveMode;return;
    }
    mapPerspective=perspectiveMode=selected;
    tilt=selected==='flat'?0:52;
    resizeMap();
    if(guiding&&following&&vehiclePoint&&!stale)nativeMap.follow(vehiclePoint,latestHeading,zoom,false);
    else move(!reducedMotion());
   });
   mapTools.append(perspective);
   syncPerspective(false);

   return {
    layout,hide,dispose,active:()=>!disposed,
    getCenter:()=>({lat:center[0],lng:center[1]}),getZoom:()=>zoom,
    setView(next,nextZoom,options={}){center=next;zoom=nextZoom;pendingBounds=null;move(options.animate);},
    panTo(next){this.setView(next,zoom,{animate:true});},
    route(points){
     const count=Math.min(20000,points.length);
     routePoints=points.length===count?points:Array.from({length:count},(_,i)=>points[Math.round(i*(points.length-1)/(count-1))]);
     remainingIndex=0;
     if(visible)void send('draw',{route:routePoints,routeProgress:0});
    },
    routeProgress(index,total){
     remainingIndex=total>1?index/(total-1)*(routePoints.length-1):0;
     if(visible)void send('draw',{routeProgress:remainingIndex});
    },
    routeAlternatives(data){
     alternativesData=data;
     if(visible)void send('draw',{alternatives:alternativesData});
    },
    fitRoute(){fit(routePoints);},fit,
    roads(coordinates){roads=coordinates;resizeMap();},
    destination(){if(visible)void send('draw',{destination:point(destination)});},
    start(){if(visible)void send('draw',{origin:point(startPoint)});},
    refreshMarker(){if(visible)void send('draw',{vehicle:vehicleFix(),stale});},
    async focusCompactPoint(point){
     try{
      const result=await plugin.updateMap({operation:'compactPoint',x:point.x,y:point.y});
      if(validPoint([result?.lon,result?.lat])&&!guiding&&panel.classList.contains('tabloh-map-expanded')){
       following=false;center=[result.lat,result.lon];pendingBounds=null;move(false);
      }
     }catch{}
    },
    catchUpCompact(next,heading,previousAt){
     if(guiding&&following)this.follow(next,heading,manualZoom?zoom:mapZoom,!reducedMotion(),previousAt);
     else if(!guiding&&!route)this.follow(next,heading,Math.max(15,zoom),!reducedMotion(),previousAt);
     else this.vehicle(next,false,previousAt);
    },
    vehicle(next,isStale,previousAt=0,tracking=null){
     const delta=(mapFix?.timestamp||0)-previousAt;
     const smooth=visible&&vehiclePoint&&next&&!isStale&&!stale&&previousAt>0&&delta>0&&delta<=6000&&core.meters(vehiclePoint,next)<=240&&!reducedMotion();
     const duration=smooth?Math.max(400,Math.min(2600,delta*1.06)):0;
     vehiclePoint=next;stale=isStale;
     if(visible)void send('draw',{vehicle:vehicleFix(),stale,duration,tracking});
    },
    follow(next,heading,nextZoom,animate,previousAt=0,recenter=false){
     const reliable=guiding&&cameraCourse?cameraCourse.read(heading,mapFix?.timestamp??positionAt):heading;
     if((guiding||headingUp)&&Number.isFinite(reliable))bearing=reliable;
     if(!guiding){this.vehicle(next,false,previousAt);this.setView([next[1],next[0]],nextZoom,{animate});return;}
     center=[next[1],next[0]];zoom=nextZoom;pendingBounds=null;
     compassMode.disabled=true;compassMode.setAttribute('aria-pressed','true');
     this.vehicle(next,false,animate?previousAt:0,{bearing,zoom,tilt,recenter,zoomAllowed:!manualZoom});
    },
    recenter(next,heading){this.follow(next,heading,zoom,false,0,true)},
    preview(){cameraCourse?.reset();compassMode.disabled=false;compassMode.setAttribute('aria-pressed',String(headingUp));if(visible)void send('draw',{tracking:null});}
   };
  }
  function trialReady(){smallVectorReady=true;announceMapVisibility();showTrial(say('MapLibre تجريبي · OSRM للتوجيه','MapLibre trial · OSRM routing'))}
  function removeSmallVector(){smallVector?.dispose();smallVector=null;smallVectorReady=false}
  function stopTrial(message){trial=false;removeSmallVector();announceMapVisibility();showTrial(message)}
  function unavailableTrial(){stopTrial(say('العرض التجريبي غير متاح. رجعنا للخريطة الحالية.','Trial view unavailable. Restored the current map.'))}
  function mountTrial(){
   if(!eligible||!trial||offlineMode||savedRouteOnly||doc.hidden||fullMapVisible||standby||doc.body.dataset.proMapVisible==='false'){
    removeSmallVector();announceMapVisibility();return;
   }
   const card=doc.querySelector('.precision-ui .nav-compass');
   if(!card||smallVector)return;
   smallVector=engine.mountCard(card,{mode:trialTheme(),unavailable:unavailableTrial,ready:trialReady});
   announceMapVisibility();
   if(latestTrialRoute)smallVector.updateRoute(latestTrialRoute);
   if(latestTrialFix)smallVector.updateFix(latestTrialFix);
  }
  function toggleTrial(){
   if(!safe())return;
   if(trial){stopTrial('');return}
   if(offlineMode||root.navigator.onLine===false){showTrial(say('العرض التجريبي يحتاج الإنترنت.','Trial view requires internet.'));return}
   if(!root.confirm(say('هل تجرّب MapLibre في كارت الخريطة؟ يطلب التطبيق من OpenFreeMap بلاطات للمنطقة المعروضة. حساب الطريق لا يتغير.','Try MapLibre on the map card? OpenFreeMap receives map tile requests for the viewed area. Your routing service does not change.')))return;
   if(!enable())return;
   trial=true;showTrial(say('هيظهر عرض MapLibre لما ترجع للكارت…','MapLibre appears when you return to the card…'));mountTrial();
  }
  function useTrialFix(fix){if(fix){latestTrialFix=fix;smallVector?.updateFix(fix)}}
  root.addEventListener('tabloh-gps-fix',event=>{
   const {fix,phase}=event.detail||{};
   if(fix&&fix.accuracy<=50)useTrialFix(fix);
   else if(['stopped','denied','error','unavailable','unsupported','error-active'].includes(phase)){
    latestTrialFix=null;smallVector?.clearFix();
   }
  });
  root.addEventListener('tabloh-drive-navigation-summary',event=>{latestTrialRoute=event.detail;smallVector?.updateRoute(latestTrialRoute)});
  root.addEventListener('offline',()=>{if(trial)unavailableTrial()});
  let standby=false;
  doc.addEventListener('tabloh-standby-visibility',event=>{standby=event.detail.open;mountTrial();resizeMap()});
  doc.addEventListener('visibilitychange',()=>{syncMapVisibility();mountTrial()});
  root.addEventListener('pagehide',()=>{navBoxSize?.disconnect();cancelResize();tileWatch?.dispose();removeSmallVector()});
  const mapExpand=button(say('خريطة كبيرة','Expand map'),()=>openBigMap(),mapTools);mapExpand.className='tabloh-map-expand-action';iconAction(mapExpand,'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>');
  function openBigMap(event){
   if(!safe()&&!enabled)return;
   const view=event?.detail,trigger=view?.trigger;
   if(view?.cardTap||view?.cardFraction)previewFitPending=false;
   if(!quickPanel.hidden)closeQuick();
   if(!view?.fromQuick)editingDestination=false;
   if(view?.startPin){pinTarget='start';searchTarget='destination';setRouteChoicesOpen(false);}
   else if(!view?.fromQuick){pinTarget='destination';}
   lastMapTrigger=trigger||doc.activeElement?.closest?.('.nav-compass[tabindex]')||doc.querySelector('.navigation-tools [data-nav-expand-map],.nav-compass[tabindex]');
   const seed=Array.isArray(view?.center)&&validPoint([view.center[1],view.center[0]])&&Number.isInteger(view.zoom)&&view.zoom>=2&&view.zoom<=21?view:null;
   if(!enabled&&!onlineConsent&&!offlineMode&&!savedRouteOnly){
    panel.open=true;panel.classList.add('tabloh-map-consent-only');
    openPicker.setAttribute('aria-expanded','false');
    requestOnline('map',()=>openBigMap(event));return;
   }
   if(!enable(seed))return;
   if(view?.cardFraction&&nativeMap)void nativeMap.focusCompactPoint(view.cardFraction);
   panel.classList.remove('tabloh-map-consent-only');
   if(!panel.open){doc.querySelectorAll('.automotive>details[open]').forEach(p=>{if(p!==panel)p.open=false});panel.open=true}
   panel.scrollTop=0;panel.classList.add('tabloh-map-expanded');panel.classList.remove('tabloh-map-show-options');openPicker.setAttribute('aria-expanded','false');
   syncMapVisibility();
   back.focus?.({preventScroll:true});refreshQuick();
   if(seed&&!guiding){
    following=seed.following===true;map.setView(seed.center,seed.zoom,{animate:false});
    {
     if(root.TablohGpsScreen&&(seed.fix||seed.mapFix||seed.lastKnown))void ensureLocation(false);
     const fix=seed.fix||seed.mapFix;
     if(!fix&&validPoint([seed.lastKnown?.lon,seed.lastKnown?.lat])){lastKnown=[seed.lastKnown.lon,seed.lastKnown.lat];if(nativeMap)nativeMap.vehicle(lastKnown,true);else{mapBox.classList?.add('tabloh-map-stale');positionMarker?.remove();positionMarker=L.circleMarker([lastKnown[1],lastKnown[0]],{renderer:routeRenderer,radius:7,color:'#fff',fillColor:'#777',fillOpacity:1,interactive:false}).addTo(map);markerPoint=lastKnown}}
     if(fix){const resumeFollowing=following;following=false;acceptFix({coords:{longitude:fix.lon,latitude:fix.lat,accuracy:fix.accuracy,approximatePermission:fix.approximatePermission,heading:fix.heading,speed:null},timestamp:fix.timestamp},null,true);following=resumeFollowing}
     if(!isFresh()&&lastKnown)status.textContent=seed.mapFix
      ?say('موقع تقريبي · الإرشاد ينتظر دقة أعلى','Approximate location · Guidance needs a more precise fix')
      :lastLocationText();
    }
   }
   if(!route&&!destination)restoreTripPreview();
   if(view?.startPin)status.textContent=say('اضغط على الخريطة لتحديد نقطة البداية.','Tap the map to choose a starting point.');
   if(route&&routeChoices.length>1&&!guiding&&!view?.startPin){setRouteChoicesOpen(true);if(!view?.cardTap&&!view?.cardFraction)fitPreview();}
   if(view?.fromQuick&&!destination&&!view?.startPin){panel.classList.add('tabloh-map-show-options');openPicker.setAttribute('aria-expanded','true');resizeMap();}
   syncPlan();mountTrial();
   if(['hospital','pharmacy','police','fuel'].includes(view?.nearby)){
    if(!panel.classList.contains('tabloh-map-show-options'))openPicker.click();
    const fold=nearTitle.parentElement;if(fold)fold.open=true;
    nearby(view.nearby);
    nearTitle.scrollIntoView?.({block:'nearest'});
   }
  }
  doc.addEventListener('tabloh-open-navigation-map',openBigMap);
  doc.addEventListener('tabloh-open-destination-search',event=>{
   if(!safe()||guiding)return;
   if(doc.body.dataset.runtime==='drive'&&doc.querySelector('.auto-nav')&&!panel.classList.contains('tabloh-map-expanded')){openQuick(event.detail?.trigger);return;}
   panel.classList.remove('tabloh-map-consent-only');
   if(panel.classList.contains('tabloh-map-expanded')){
    panel.classList.add('tabloh-map-show-options');openPicker.setAttribute('aria-expanded','true');
   }
   if(!panel.open){doc.querySelectorAll('.automotive>details[open]').forEach(p=>{if(p!==panel)p.open=false});panel.open=true}
   // Opening a map/search panel must not invoke the Android keyboard.
   root.requestAnimationFrame?.(()=>{if(panel.open)panel.querySelector('.tabloh-search-line button:not([hidden])')?.focus({preventScroll:true})});
  });
  panel.addEventListener('toggle',()=>{syncMapVisibility();mountTrial();if(!panel.open){setRouteChoicesOpen(false);panel.classList.remove('tabloh-map-expanded','tabloh-map-show-options','tabloh-map-consent-only');openPicker.setAttribute('aria-expanded','false');resetNearby();cancelLocationWait()}});
  panel.addEventListener('keydown',e=>{if(e.key!=='Escape'||!panel.classList.contains('tabloh-map-expanded'))return;e.preventDefault();e.stopPropagation();if(routeChoicesOpen)setRouteChoicesOpen(false);else closeBigMap()});
  const settingsShortcut=button(say('إعدادات الملاحة','Navigation settings'),event=>openSettings(event.currentTarget),doc.createDocumentFragment());
  settingsShortcut.className='nav-foldout tabloh-settings-shortcut';
  settings.before(settingsShortcut);
  settings.querySelector(':scope>summary')?.setAttribute('hidden','');
  settings.open=true;
  const groups=doc.createElement('div');groups.className='tabloh-settings-groups';settings.append(groups);
  function settingGroup(label,node,fold=false){
   const section=doc.createElement(fold?'details':'section');section.className='tabloh-settings-group';
   const title=doc.createElement(fold?'summary':'h3');title.textContent=label;section.append(title,node);groups.append(section);return section;
  }
  const mapSettings=doc.getElementById('navMapSettings')||doc.createElement('div');
  mapSettings.classList.add('tabloh-nav-tools','tabloh-settings-actions');
  settingGroup(say('الخريطة والموقع','Map and location'),mapSettings);
  addRendererChoice(mapSettings);
  const zoomKey='tabloh:nav:fixedZoom:v1';
  function preferredZoom(){
   try{const z=Number(root.localStorage.getItem(zoomKey));return z>=2&&z<=21?z:null}catch{return null}
  }
  const lockZoom=button('',()=>{
   if(!safe())return;
   try{
    if(preferredZoom())root.localStorage.removeItem(zoomKey);
    else root.localStorage.setItem(zoomKey,String(map?.getZoom?.()||16));
    manualZoom=!!preferredZoom();refreshZoomLock();
   }catch{status.textContent=say('تعذر حفظ التكبير','Could not save zoom')}
  },mapSettings);
  function refreshZoomLock(){
   const z=preferredZoom();
   lockZoom.textContent=z?say('الرجوع للتكبير التلقائي','Restore automatic zoom'):say('حفظ التكبير أثناء القيادة','Remember driving zoom');
   lockZoom.setAttribute('aria-pressed',String(!!z));
  }
  function rememberZoom(z){
   if(guiding&&manualZoom&&Number.isFinite(z)&&preferredZoom())try{root.localStorage.setItem(zoomKey,String(Math.max(2,Math.min(21,z))))}catch{}
  }
  refreshZoomLock();
  addMarkerChoice();
  const attachCompactControls=()=>queueMicrotask(()=>root.TablohCockpitV4?.addMapControls(mapSettings));
  if(late)attachCompactControls();
  else doc.addEventListener('tabloh-cockpit-ready',attachCompactControls,{once:true});
  settingGroup(say('التوجيه والرحلة','Guidance and trip'),guidanceSettings);
  settingGroup(say('الأماكن المحفوظة','Saved places'),managePlaces,true);
  // Native itinerary requests never fall back to a different vehicle or omit stops.
  const itinerary=doc.createElement('div'),stops=[];
  let routingCosting='auto',plannedVia=[],remainingVia=[];
  const nativePlanActive=()=>routingCosting==='motorcycle'||plannedVia.length>0||route?.tablohNativePlan===true;
  itinerary.className='tabloh-itinerary';
  const stopGroup=settingGroup(say('محطات الرحلة','Trip stops'),itinerary,true);
  function drawStops(){
   itinerary.replaceChildren();
   const hint=doc.createElement('p');
   hint.textContent=nativeTrip?say('رتّب المحطات واحسب الرحلة كاملة من الطرق المحمّلة.','Order stops and calculate the full trip on downloaded roads.'):say('اختر كل محطة عند التوقف.','Select each stop when parked.');
   itinerary.append(hint);
   if(nativeTrip){
    const mode=doc.createElement('select');
    mode.setAttribute('aria-label',say('نوع المركبة للتوجيه المحلي','Vehicle type for offline routing'));
    for(const [value,label] of [['auto',say('سيارة','Car')],['motorcycle',say('موتوسيكل • طرق محمّلة','Motorcycle • downloaded roads')]]){
     const option=doc.createElement('option');option.value=value;option.textContent=label;mode.append(option);
    }
    mode.value=routingCosting;mode.disabled=guiding||requesting||!safe();
    mode.onchange=()=>{
     if(!safe()||guiding||requesting){mode.value=routingCosting;return}
     routingCosting=mode.value==='motorcycle'?'motorcycle':'auto';invalidateRoute();lastRoute=-Infinity;drawStops();
     setText(status,say('تم تغيير نوع المركبة. احسب المسار من جديد.','Vehicle type changed. Calculate a new route.'));
    };
    itinerary.append(mode);
   }
   const choices=doc.createElement('select');
   choices.setAttribute('aria-label',say('إضافة محطة','Add stop'));
   const sources=[];
   if(destination)sources.push({name:selectedText,point:destination});
   for(const key of ['home','work'])if(places[key])sources.push({name:key==='home'?say('البيت','Home'):say('الشغل','Work'),point:places[key]});
   sources.push(...favorites);
   const controls=doc.createElement('div');controls.className='tabloh-nav-tools';itinerary.append(controls);
   if(sources.length){
    sources.forEach((entry,i)=>{const opt=doc.createElement('option');opt.value=String(i);opt.textContent=entry.name;choices.append(opt)});
    controls.append(choices);
    const add=button(say('أضف محطة','Add stop'),()=>{
     if(!safe()||guiding||stops.length>=10)return;
     const item=sources[Number(choices.value)];if(!item||!core.valid(item.point))return;
     stops.push({name:item.name,point:item.point.slice()});drawStops();
    },controls);add.disabled=guiding||stops.length>=10;
   }else hint.textContent=say('اختر وجهة أو احفظ مكانًا لإضافة محطة.','Choose a destination or save a place to add a stop.');
   if(nativeTrip&&stops.length>=2){
    const full=button(say('احسب الرحلة كاملة بدون إنترنت','Calculate full trip offline'),()=>{
     if(!safe()||guiding||requesting||!enable())return;
     const last=stops.at(-1),via=stops.slice(0,-1).map(stop=>stop.point.slice());
     settingsDialog.close();startPoint=null;startLabel='';paintStartPoint();restoreDestinationField();
     pinTarget='destination';select(last.point,last.name);plannedVia=via;lastRoute=-Infinity;
     planOpen=true;syncPlan();openBigMap();void previewRoute();
    },itinerary);full.disabled=guiding||requesting||!safe();
   }
   stops.forEach((stop,i)=>{
    const line=doc.createElement('div');line.className='tabloh-nav-tools';itinerary.append(line);
    const go=button((i+1)+' · '+stop.name,()=>{
     if(!safe()||guiding||!enable())return;
     settingsDialog.close();startPoint=null;startLabel='';paintStartPoint();restoreDestinationField();
     pinTarget='destination';select(stop.point,stop.name);planOpen=true;syncPlan();openBigMap();void previewRoute();
    },line);go.disabled=guiding;
    if(i)button(say('قدّم','Move up'),()=>{
     if(!safe()||guiding)return;
     [stops[i-1],stops[i]]=[stop,stops[i-1]];drawStops();
    },line);
    button(say('إزالة','Remove'),()=>{if(safe()&&!guiding){stops.splice(i,1);drawStops()}},line);
   });
  }
  settingsDialog.addEventListener('tabloh-nav-settings-opened',drawStops);
  stopGroup.addEventListener('toggle',()=>{if(stopGroup.open)drawStops()});
  const externalOptions=doc.createElement('div');externalOptions.id='navExternalOptions';externalOptions.className='tabloh-nav-tools tabloh-settings-actions';
  settingsTools.append(externalOptions);
  const savedRoutesBody=doc.createElement('div'),savedRoutesList=doc.createElement('div'),savedRoutesNote=doc.createElement('p');
  savedRoutesList.className='tabloh-saved-route-list';savedRoutesNote.setAttribute('role','status');
  savedRoutesBody.append(savedRoutesNote,savedRoutesList);
  const savedRoutesGroup=settingGroup(say('المسارات المحفوظة','Saved routes'),savedRoutesBody,true);
  function storedRoutes(){
   try{return readSavedRoutes(core,root.localStorage?.getItem(SAVED_ROUTES_KEY))}catch{return []}
  }
  function persistRoutes(values){
   try{if(!root.localStorage)return false;root.localStorage.setItem(SAVED_ROUTES_KEY,JSON.stringify(values));return true}catch{return false}
  }
  const saveRouteAction=button(say('احفظ المسار','Save route'),()=>{
   if(!safe()||guiding||requesting||!route||!destination)return;
   const item=cleanSavedRoute(core,{at:Date.now(),destination,label:selectedText,route});
   if(!item){setText(status,say('المسار كبير أو غير صالح للحفظ الخفيف.','This route is too large or invalid for lightweight saving.'));return}
   const stored=storedRoutes(),same=stored.findIndex(previous=>JSON.stringify(previous.route.geometry.coordinates)===JSON.stringify(item.route.geometry.coordinates));
   if(same>=0){setText(status,say('المسار محفوظ على الجهاز بالفعل.','Route is already saved on this device.'));return}
   if(stored.length>=SAVED_ROUTE_LIMIT){setText(status,say('الحد ٣ مسارات. احذف مسارًا من إعدادات الملاحة أولًا.','Up to three routes can be saved. Remove one in Navigation settings first.'));return}
   if(!persistRoutes([item,...stored])){setText(status,say('تعذر حفظ المسار على الجهاز.','Could not save the route on this device.'));return}
   setText(status,say('المسار محفوظ على الجهاز بدون تنزيل خريطة.','Route saved on this device without downloading a map.'));
  },mapTools);saveRouteAction.className='tabloh-save-route';saveRouteAction.hidden=true;
  const onlineSavedAction=button(say('فعّل الخريطة أونلاين','Enable online maps'),()=>{
   if(!safe()||guiding||!savedRouteOnly||!allowOnline())return;
   savedRouteOnly=false;root.TablohCockpitV4?.setDriveLive(liveCard&&!nativeSelected);refreshSavedActions();syncDownloadedMap();attachTiles();resizeMap();
  },mapTools);onlineSavedAction.className='tabloh-saved-online';onlineSavedAction.hidden=true;
  const savedLocation=button(say('حدد موقعي لبدء التوجيه','Get my location to start guidance'),()=>{
   if(savedRouteOnly&&safe()&&!guiding)void locate();
  },mapTools);savedLocation.className='tabloh-saved-locate';savedLocation.hidden=true;
  function refreshSavedActions(){
   saveRouteAction.hidden=!route||guiding||!safe();
   onlineSavedAction.hidden=!savedRouteOnly||guiding||!safe();
   savedLocation.hidden=!savedRouteOnly||guiding||!safe()||isFresh();
  }
  function renderSavedRoutes(){
   const values=storedRoutes();savedRoutesList.replaceChildren();
   setText(savedRoutesNote,values.length?
    say('خط السير والتعليمات محفوظة. الخريطة تنزيل منفصل، وإعادة الحساب أوفلاين تحتاج طرقًا محمّلة.','The route line and directions are saved. Maps are a separate download and offline rerouting needs downloaded roads.'):
    say('مفيش مسارات محفوظة. احفظ مسارًا من معاينة الخريطة.','No saved routes. Save a route from the map preview.'));
   values.forEach((item,index)=>{
    const row=doc.createElement('div');
    const open=button(item.label||say('مسار محفوظ','Saved route'),()=>{
     if(!safe()||guiding)return;
     if(item.route.tablohNativePlan&&!nativeTrip){setText(savedRoutesNote,say('المسار محتاج دعم التوجيه متعدد المحطات في النسخة دي.','This route needs the multi-stop navigation engine.'));return}
     savedRouteOnly=true;offlineMode=false;removeSmallVector();resetNearby();
     // Hide an already running online surface before recentering on a saved origin.
     nativeMap?.hide();root.TablohCockpitV4?.setDriveLive(false);
     if(tiles&&map?.hasLayer?.(tiles))tiles.remove();
     tileWatch?.setVisible(false);
     settingsDialog.close();
     const seed=item.route.geometry.coordinates[0];
     openBigMap({detail:{center:[seed[1],seed[0]],zoom:15}});
     if(!map||!panel.open)return;
     restoreDestinationField();startPoint=null;startLabel='';paintStartPoint();
     select(item.destination,item.label);routingCosting=item.route.tablohCosting||'auto';
     useRoute(core.route(item.route),true);
     setText(status,say('مسار محفوظ على الجهاز. لو خرجت عنه، إعادة الحساب تحتاج طرقًا محمّلة.','Saved route on this device. Offline rerouting requires downloaded roads.'));
    },row);
    open.title=item.label;
    const remove=button(say('حذف','Delete'),()=>{
     if(!safe()||guiding)return;
     const latest=storedRoutes();
     if(latest[index]?.at!==item.at||!root.confirm(say('تحذف المسار المحفوظ من الجهاز؟','Delete this saved route from this device?')))return;
     if(persistRoutes(latest.filter((_,i)=>i!==index)))renderSavedRoutes();
     else setText(savedRoutesNote,say('تعذر حذف المسار.','Could not delete the route.'));
    },row);
    remove.setAttribute('aria-label',say('حذف المسار: ','Delete route: ')+(item.label||String(index+1)));
    savedRoutesList.append(row);
   });
  }
  savedRoutesGroup.addEventListener('toggle',()=>{if(savedRoutesGroup.open)renderSavedRoutes()});
  settingsDialog.addEventListener('tabloh-nav-settings-opened',renderSavedRoutes);
  const advancedGroup=settingGroup(say('خيارات متقدمة وتجريبية','Advanced and experimental'),settingsTools,true);
  const displayAdvanced=()=>{advancedGroup.hidden=!settingsTools.querySelector('button:not([hidden])')};
  displayAdvanced();
  if(root.MutationObserver)new root.MutationObserver(displayAdvanced).observe(settingsTools,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  const diagnosticsBody=doc.createElement('div');diagnosticsBody.className='tabloh-nav-diagnostics';
  const diagnosticRows=doc.createElement('dl'),diagnosticReport=doc.createElement('textarea'),diagnosticStatus=doc.createElement('p');
  diagnosticReport.hidden=true;diagnosticReport.readOnly=true;diagnosticReport.rows=8;
  diagnosticReport.setAttribute('aria-label',say('تقرير الملاحة للنسخ','Copyable navigation report'));
  diagnosticStatus.setAttribute('role','status');
  const diagnosticHint=doc.createElement('p');diagnosticHint.textContent=say('قياسات الجلسة الحالية فقط. التقرير لا يحتوي على موقعك أو وجهتك.','Current session measurements only. Your location and destination are not included.');
  diagnosticsBody.append(diagnosticHint);
  const diagnosticButtons=doc.createElement('div');diagnosticButtons.className='tabloh-nav-tools';
  button(say('تحديث القراءة','Refresh reading'),()=>renderNavDiagnostics(),diagnosticButtons);
  button(say('نسخ التقرير','Copy report'),async()=>{
   if(!safe())return;
   const report=JSON.stringify(renderNavDiagnostics(),null,2);
   diagnosticReport.value=report;
   try{
    if(!root.navigator?.clipboard?.writeText)throw Error('clipboard-unavailable');
    await root.navigator.clipboard.writeText(report);
    diagnosticReport.hidden=true;setText(diagnosticStatus,say('اتنسخ التقرير.','Report copied.'));
   }catch{
    diagnosticReport.hidden=false;diagnosticReport.focus?.();diagnosticReport.select?.();
    setText(diagnosticStatus,say('التقرير جاهز للنسخ يدويًا.','Select and copy the report manually.'));
   }
  },diagnosticButtons);
  diagnosticsBody.append(diagnosticButtons,diagnosticStatus,diagnosticReport,diagnosticRows);
  const diagnosticsGroup=settingGroup(say('تشخيص الملاحة','Navigation diagnostics'),diagnosticsBody,true);
  diagnosticsGroup.addEventListener('toggle',()=>{if(diagnosticsGroup.open)renderNavDiagnostics();else{diagnosticReport.hidden=true;setText(diagnosticStatus,'');}});
  function renderNavDiagnostics(){
   const activeFix=freshMapFix();
   const age=lastMeasureFix?Math.max(0,(Date.now()-lastMeasureFix.at)/1000):null;
   const online=typeof root.navigator?.onLine==='boolean'?root.navigator.onLine?'online':'offline':'unknown';
   const renderer=map?nativeMap?'maplibre':'leaflet':'not-open';
   const usingLocalVector=!!(nativeMap&&(displayedTripPack||viewMapPack||automaticGovernorate)&&(online==='offline'||offlineMode||viewMapPack));
   const localRoute=route?.source==='downloaded'||offlineMode;
   const snapshot=navigationDiagnostics({...navMetrics,
    gps:isFresh()?'fresh':activeFix?'approximate':navPermission==='denied'?'denied':lastMeasureFix?'stale':enabled?'waiting':'inactive',
    permission:navPermission,accuracyM:lastMeasureFix?.accuracy,fixAgeSec:age,
    heading:Number.isFinite(latestHeading)&&activeFix?'reliable':'unavailable',
    renderer,mapSource:usingLocalVector?'local-vector':offlineMode?'local-roads':renderer==='maplibre'?'openfreemap':renderer==='leaflet'?'osm-raster':'none',
    routeEngine:localRoute?'local':route?.provider|| (route?'online':'none'),network:online,
    localMap:displayedTripPack||viewMapPack||automaticGovernorate?'ready':route?'missing':'unchecked',
    localRouting:displayedTripPack?'ready':tripCoverageReady||localRoute?'roads-only':route?'missing':'unchecked',
    activity:guiding?'guiding':route?'preview':'idle'
   });
   const fields=[
    ['gps','GPS','GPS'],['accuracyM','دقة الموقع (م)','Location accuracy (m)'],['fixAgeSec','عمر القراءة (ث)','Fix age (s)'],
    ['permission','إذن الموقع','Location permission'],['speedSource','مصدر السرعة','Speed source'],['heading','الاتجاه','Heading'],
    ['renderer','محرك العرض','Renderer'],['mapSource','مصدر الخريطة','Map source'],['routeEngine','محرك المسار','Route engine'],
    ['network','الاتصال','Network'],['localMap','الخريطة المحفوظة','Offline map'],['localRouting','طرق المنطقة','Offline routing'],
    ['activity','وضع الملاحة','Navigation mode'],['lastError','آخر خطأ','Last error'],['mapInitMs','تهيئة الخريطة (مللي ثانية)','Map setup (ms)'],
    ['firstFixMs','انتظار أول موقع دقيق (مللي ثانية)','First precise fix (ms)'],['searchMs','آخر بحث (مللي ثانية)','Last search (ms)'],
    ['routeMs','حساب الطريق (مللي ثانية)','Last route (ms)'],['rerouteMs','إعادة التوجيه (مللي ثانية)','Last reroute (ms)']
   ];
   const readable={
    unknown:say('غير مقاس','Unknown'),fresh:say('حديث ودقيق','Fresh and precise'),approximate:say('تقريبي','Approximate'),
    stale:say('قراءة قديمة','Stale'),waiting:say('بانتظار قراءة','Waiting'),denied:say('غير مسموح','Denied'),inactive:say('غير نشط','Inactive'),
    precise:say('دقيق','Precise'),'not-checked':say('لم يُطلب','Not checked'),none:say('لا يوجد','None'),
    reliable:say('موثوق','Reliable'),unavailable:say('غير متاح','Unavailable'),maplibre:'MapLibre Native',leaflet:'Leaflet','not-open':say('مغلق','Not open'),
    openfreemap:'OpenFreeMap','osm-raster':'OpenStreetMap','local-vector':say('خريطة محمّلة','Downloaded map'),'local-roads':say('طرق محلية فقط','Local roads only'),
    geoapify:'Geoapify',valhalla:'Valhalla',ors:'OpenRouteService',osrm:'OSRM',local:say('محرك محلي','Local engine'),online:say('متصل','Online'),offline:say('غير متصل','Offline'),
    ready:say('جاهز','Ready'),missing:say('غير جاهز','Not ready'),'roads-only':say('طرق فقط','Roads only'),unchecked:say('غير مفحوص','Unchecked'),
    guiding:say('توجيه','Guiding'),preview:say('معاينة','Preview'),idle:say('في الانتظار','Idle'),
    'location-denied':say('إذن الموقع مرفوض','Location permission denied'),'location-unavailable':say('الموقع غير متاح','Location unavailable'),
    'search-timeout':say('انتهت مهلة البحث','Search timed out'),'search-unavailable':say('خدمة البحث غير متاحة','Search unavailable'),
    'route-timeout':say('انتهت مهلة حساب الطريق','Route timed out'),'route-unavailable':say('حساب الطريق غير متاح','Route unavailable'),
    'route-offline':say('حساب الطريق غير متاح بدون نت','Offline route unavailable'),'voice-unavailable':say('صوت التوجيه غير متاح','Voice unavailable')
   };
   diagnosticRows.replaceChildren();
   for(const [key,ar,eng] of fields){
    const term=doc.createElement('dt'),value=doc.createElement('dd');term.textContent=say(ar,eng);
    value.textContent=typeof snapshot[key]==='number'?format.format(snapshot[key]):readable[snapshot[key]]||'–';diagnosticRows.append(term,value);
   }
   return snapshot;
  }
  const privacyLinkInSettings=doc.createElement('a');privacyLinkInSettings.href='../privacy/index.html';privacyLinkInSettings.className='tabloh-settings-privacy';privacyLinkInSettings.textContent=say('سياسة الخصوصية','Privacy policy');
  settingsDialog.append(settings,privacyLinkInSettings);doc.body.append(settingsDialog);renderPlaces();
  mapBox.hidden=true;status.className='tabloh-nav-status';
  input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();runSearch()}});
   const field=input.closest?.('.nav-destination-field');
   searchActions.prepend(field||input);searchActions.append(mapExpand);
   const secondary=doc.createElement('div');secondary.className='tabloh-nav-secondary';
   secondary.append(activate,favoriteAdd);
   const nearbyFold=doc.createElement('details');nearbyFold.className='tabloh-nav-nearby';
   nearbyFold.append(nearTitle,nearButtons,nearStatus,nearResults);
   searchExtras.append(secondary,favoriteEdit,shortcuts,favoriteTitle,favoriteRows,recentFold,nearbyFold);
   picker.append(heading,searchActions,searchStatus,onlinePrompt,results,controls,openGoogle,searchExtras);
   const extras=doc.createElement('div');extras.className='tabloh-map-options';
   alternatives.className='tabloh-route-choices';alternatives.id='tabloh-route-choices';alternatives.hidden=true;
   alternatives.setAttribute('aria-label',say('اختيار المسار','Choose a route'));
   extras.append(picker);stage.append(mapTools,extras,alternatives,guidance,mapBox,status,planBar);renderFavorites();
  const regions=doc.createElement('details'),regionTitle=doc.createElement('summary'),regionList=doc.createElement('select'),regionInfo=doc.createElement('p'),file=doc.createElement('input');
  const legacyRegions=doc.createElement('details'),legacyTitle=doc.createElement('summary');
  regionTitle.textContent=say('خرائط دون إنترنت','Offline maps');
  legacyTitle.textContent=say('استيراد وإدارة حزم الطرق','Import and manage road-only bundles');
  file.type='file';file.accept='.json,.roads,application/json,application/octet-stream';file.setAttribute('aria-label',say('استيراد حزمة طرق','Import roads bundle'));
  regionList.setAttribute('aria-label',say('حزمة طرق محلية','Local road bundle'));
  regions.className='tabloh-settings-group tabloh-settings-offline';
  legacyRegions.append(legacyTitle,regionInfo,regionList,file);regions.append(regionTitle,legacyRegions);groups.prepend(regions);
  const offlineButton=button(say('استخدم الطرق المحمّلة','Use downloaded roads'),()=>{},legacyRegions);
  const onlineButton=button(say('ارجع للأونلاين','Return online'),()=>{},legacyRegions);
  const removeRegion=button(say('احذف حزمة الطرق','Delete road bundle'),()=>{},legacyRegions);
  const packs=new Map();let syncDistricts=()=>{};
  let autoRegion=null;
  regionInfo.textContent=say('حزم الطرق القديمة لا تشمل خريطة كاملة.','Road-only bundles don’t include a complete map.');
  async function regionDB(){if(!root.TablohActiveVehicle)throw Error('storage-unavailable');return root.TablohActiveVehicle.open()}
  async function refreshRegions(){let db;try{db=await regionDB();const rows=await new Promise((resolve,reject)=>{const tx=db.transaction('settings','readonly'),req=tx.objectStore('settings').getAll();tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error)});packs.clear();regionList.replaceChildren();for(const row of rows){if(!String(row.id).startsWith('offlineRoads:'))continue;try{const p=root.TablohOfflineRouting.validate(row.value);packs.set(p.id,p);const opt=doc.createElement('option');opt.value=p.id;opt.textContent=p.name+' · '+p.updated;regionList.append(opt)}catch{}}}catch(error){regionInfo.textContent=error.message}finally{db?.close()}}
  async function installRegion(pack,bytes){root.TablohOfflineRouting.validate(pack);const storageBytes=new Blob([JSON.stringify(pack)]).size;const estimate=await root.navigator.storage?.estimate?.();if(estimate&&estimate.quota-estimate.usage<storageBytes*2)throw Error('insufficient-storage');let db;try{db=await regionDB();await new Promise((resolve,reject)=>{const tx=db.transaction('settings','readwrite');tx.objectStore('settings').put({id:'offlineRoads:'+pack.id,value:pack,updatedAt:new Date().toISOString()});tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('storage-failed'))});await refreshRegions();regionList.value=pack.id;regionInfo.textContent=pack.attribution+' · '+pack.license+' · '+(storageBytes/1048576).toFixed(2)+' MB '+say('تخزين','storage')}finally{db?.close()}}
  file.onchange=async()=>{try{const f=file.files?.[0];if(!f||f.size>20*1048576)throw Error('region-file-limit-20MB');await installRegion(await root.TablohRegionDownload.decode(new Uint8Array(await f.arrayBuffer()),f.name.endsWith('.roads')?'gzip':'none'),f.size)}catch(error){regionInfo.textContent=error.message}finally{file.value=''}};
  let clearDistrictMap=()=>{};
  function drawDistrictMap(pack,roads){
   const day=doc.body.dataset.p7Mode==='light';
   mapBox.classList.add('tabloh-district-map');
   const palette=day?['#acc5d2','#fff']:['#37526b','#7193aa'];
   const render=offlineRenderer||=L.canvas?.();
   const group=L.featureGroup().addTo(map);
   const add=(geometry,color,weight)=>L.geoJSON(geometry,{renderer:render,interactive:false,
    style:{color,weight,lineJoin:'round',lineCap:'round'}}).addTo(group);
   add(roads,palette[0],5);add(roads,palette[1],2.7);
   const named=new Map();
   for(const [a,b,,,name] of pack.edges){
    if(typeof name!=='string'||!name.trim())continue;
    const line=[pack.nodes[a],pack.nodes[b]],distance=core.meters(...line);
    const existing=named.get(name);
    if(!existing||distance>existing.distance)named.set(name,{distance,line,name});
   }
   const names=[...named.values()].sort((a,b)=>b.distance-a.distance);
   const labels=L.layerGroup().addTo(map);
   let lastKey='';
   const paint=()=>{
    if(!mapIsVisible())return;
    const zoom=map.getZoom(),size=map.getSize(),center=map.getCenter();
    const key=[zoom,size.x,size.y,center.lat.toFixed(4),center.lng.toFixed(4),map.getBearing?.()].join(':');
    if(key===lastKey)return;
    lastKey=key;labels.clearLayers();
    if(zoom<14||size.x<100||guiding&&following)return;
    const slots=[];
    for(const {line:[[x,y],[u,v]],name} of names){
     const ll=[(y+v)/2,(x+u)/2],pt=map.latLngToContainerPoint(ll);
     if(pt.x<85||pt.x>size.x-75||pt.y<89||pt.y>size.y-64)continue;
     if(slots.some(q=>Math.abs(pt.x-q.x)<147&&Math.abs(pt.y-q.y)<46))continue;
     if(destination&&map.latLngToContainerPoint([destination[1],destination[0]]).distanceTo(pt)<80)continue;
     const text=doc.createElement('span');text.textContent=name;text.dir='auto';
     const icon=L.divIcon({html:text,className:'tabloh-street-label',iconSize:[136,24],iconAnchor:[68,12]});
     L.marker(ll,{icon,interactive:false,keyboard:false,zIndexOffset:-500}).addTo(labels);
     slots.push(pt);if(slots.length>=12)break;
    }
   };
   map.on('moveend zoomend resize',paint);paint();
   clearDistrictMap=()=>{
    map.off('moveend zoomend resize',paint);labels.remove();
    mapBox.classList.remove('tabloh-district-map');clearDistrictMap=()=>{};
   };
   return group;
  }
  function showDownloadedRoads(pack){
   if(!pack||!map)return;
   tileWatch?.setVisible(false);tiles?.remove();tileStatus('ready');
   const edges=new Map();
   for(const [a,b] of pack.edges){
    const u=pack.nodes[a].join(','),v=pack.nodes[b].join(',');
    const key=u<v?u+':'+v:v+':'+u;
    if(!edges.has(key))edges.set(key,[pack.nodes[a],pack.nodes[b]]);
   }
   const roads={type:'MultiLineString',coordinates:[...edges.values()]};
   if(nativeMap){
    nativeMap.roads(roads.coordinates.slice(0,32000));
    return;
   }
   clearDistrictMap();offlineRoadLayer?.remove();
   if(lastRoadAttribution)map.attributionControl?.removeAttribution(lastRoadAttribution);
   lastRoadAttribution=pack.attribution.replace(/[<>]/g,'');
   offlineRoadLayer=root.TablohDistricts?.some(m=>m.kind==='roads'&&m.id===pack.id)&&L.featureGroup?drawDistrictMap(pack,roads):L.geoJSON(roads,{renderer:(offlineRenderer||=L.canvas?.()),style:{color:'#777',weight:2}}).addTo(map);
   map.attributionControl?.addAttribution(lastRoadAttribution);
   routeLayer?.bringToFront?.();positionMarker?.bringToFront?.();
  }
  function hideDownloadedRoads(){
   nativeMap?.roads([]);
   clearDistrictMap();offlineRoadLayer?.remove();offlineRoadLayer=null;
   if(lastRoadAttribution)map?.attributionControl?.removeAttribution(lastRoadAttribution);
   lastRoadAttribution='';
  }
  offlineButton.onclick=()=>{
   region=packs.get(regionList.value);
   if(!region){regionInfo.textContent=say('استورد منطقة صالحة أولًا','Import a valid region first');return}
   invalidateRoute();autoRegion=null;offlineMode=true;stopTrial('');enabled=true;activate.disabled=false;activate.hidden=false;
   mapBox.hidden=false;initMap();showDownloadedRoads(region);
   if(nativeMap)nativeMap.fit([region.bounds.slice(0,2),region.bounds.slice(2)]);
   else map.fitBounds(offlineRoadLayer.getBounds());
   regionInfo.textContent=say('بتستخدم حزمة طرق قديمة؛ الخريطة الكاملة مش متاحة.','Using a legacy roads-only bundle; full map unavailable.')+' · '+region.attribution;
  };
  onlineButton.onclick=()=>{if(!offlineMode||!allowOnline())return;invalidateRoute();offlineMode=false;syncGovernorate(freshMapFix(),true);activate.hidden=false;activate.disabled=false;hideDownloadedRoads();attachTiles();resizeMap()};
  removeRegion.onclick=async()=>{const id=regionList.value;if(!id||!root.confirm(say('حذف بيانات المنطقة؟','Delete region data?')))return;let db;try{db=await regionDB();await new Promise((resolve,reject)=>{const tx=db.transaction('settings','readwrite');tx.objectStore('settings').delete('offlineRoads:'+id);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)});if(region?.id===id){invalidateRoute();region=null;hideDownloadedRoads()}await refreshRegions();syncDistricts();syncDownloadedMap();refreshTripOffer()}catch(error){regionInfo.textContent=error.message}finally{db?.close()}};
  let offlineRoadLayer,offlineRenderer,lastRoadAttribution='';const regionsReady=refreshRegions();
  let showDistrictArea=null;
  const districtSearch=root.TablohDistrictSearch;
  if(districtSearch&&root.TablohDistricts&&root.caches){
   const shelf=doc.createElement('div');shelf.className='tabloh-districts';
   const districtGroup=settingGroup(say('مناطق مصر • بحث وطرق','Egypt • places and roads'),shelf,true);
   districtGroup.classList.add('tabloh-district-group');regions.insertBefore(districtGroup,legacyRegions);
   const info=doc.createElement('p'),credit=doc.createElement('a');
   info.textContent=say('تغطية محدودة حول كل مركز. البحث أوسع من الطرق. طرق سيارات فقط بدون خريطة كاملة.','Limited central coverage. Search extends beyond roads. Car roads only, no full basemap.');
   credit.textContent='© OpenStreetMap contributors · ODbL 1.0 · '+root.TablohDistricts[0].updated;
   credit.href='https://www.openstreetmap.org/copyright';credit.target='_blank';credit.rel='noopener noreferrer';
   shelf.append(info,credit);
   const filters=doc.createElement('div'),coverage=doc.createElement('p'),sections=[];
   filters.className='tabloh-nav-tools';coverage.setAttribute('role','status');
   shelf.append(filters,coverage);
   function filterDistricts(points,rectangle){
    let count=0;
    for(const [meta,item] of sections){
     item.hidden=!!points&&!districtSearch.overlaps(meta.bounds,points,rectangle);
     if(!item.hidden)count++;
    }
    coverage.textContent=!points?'':count?
     say('مناطق متقاطعة فقط. لا تضمن تغطية المسار أو المساحة بالكامل.','Intersecting districts only. Full coverage is not guaranteed.'):
     say('لا توجد حزم متقاطعة.','No intersecting packages.');
   }
   button(say('مساحة على الخريطة','Map area'),()=>{
    if(!safe()||guiding||busy||!enable())return;
    areaPick={first:null,district:true};settingsDialog.close();openBigMap();setRouteChoicesOpen(false);
    setText(status,say('اضغط على أول ركن من المنطقة.','Tap the first corner.'));
   },filters);
   button(say('حول المسار','Route corridor'),()=>{
    if(!safe()||busy)return;
    const points=route?.geometry?.coordinates;
    if(!points?.length){filterDistricts(null);coverage.textContent=say('اعرض المسار أولًا.','Preview a route first.');return}
    filterDistricts(points,false);
   },filters);
   button(say('الكل','All'),()=>filterDistricts(null),filters);
   showDistrictArea=points=>{filterDistricts(points,true);openSettings();regions.open=true;districtGroup.open=true;districtGroup.scrollIntoView?.({block:'center'})};
   const renderers=[];
   let busy=false;
   for(const meta of root.TablohDistricts.filter(m=>m.kind==='search')){
    const road=root.TablohDistricts.find(m=>m.kind==='roads'&&m.name===meta.name);
    const item=doc.createElement('section'),title=doc.createElement('strong'),note=doc.createElement('small');
    title.textContent=(en?meta.en:meta.name)+' · '+meta.count+' '+say('سجل','records');
    note.setAttribute('role','status');shelf.append(item);sections.push([meta,item]);item.append(title);
    for(const row of [meta,road].filter(Boolean)){
     const places=row.kind==='search',action=button('',async()=>{
      if(!safe()||busy||guiding)return;
      busy=true;renderers.forEach(f=>f());
      const controller=new AbortController();
      const cancel=button(say('إيقاف','Pause'),()=>controller.abort(),item);
      try{
       const options={signal:controller.signal,onProgress:({received,total})=>{note.textContent=Math.floor(received*100/total)+'%'}};
       if(places&&districtSearch.has(row.id)){
        if(!root.confirm(say('حذف بحث المنطقة؟','Delete local places?')))return;
        await districtSearch.remove(row);results.replaceChildren();note.textContent='';return;
       }
       if(!places&&packs.get(row.id)?.districtDigest===row.sha256){
        regionList.value=row.id;legacyRegions.open=regions.open=true;
        offlineButton.onclick();note.textContent=regionInfo.textContent;return;
       }
       if(places)await districtSearch.install(row,options);
       else{
        if(packs.has(row.id)&&!root.confirm(say('استبدال حزمة الطرق المحفوظة بالإصدار الجديد؟','Replace the stored road pack with this version?')))return;
        const ready=await root.TablohRegionDownload.download(row,options);
        await installRegion({...ready.pack,districtDigest:row.sha256},ready.bytes);await ready.complete();
       }
       note.textContent=places?say('جاهز للبحث دون نت','Available offline'):say('الطرق جاهزة. اختر استخدامها أو احذفها من خرائط دون إنترنت.','Roads ready. Select to use or delete under Offline maps.');
      }catch(e){note.textContent=e.message==='storage-unavailable'?say('افتح التطبيق الرئيسي لتهيئة التخزين ثم عُد للملاحة','Open the main app to initialize storage first'):controller.signal.aborted?say('تم الإيقاف','Paused'):say('تعذر إتمام العملية. تحقق من الاتصال والمساحة ثم أعد المحاولة.','Check storage and connection and retry.')}
      finally{busy=false;cancel.remove();renderers.forEach(f=>f())}
     },item);
     action.dataset.pack=row.id;
     const render=()=>{
      const installed=places?districtSearch.has(row.id):packs.get(row.id)?.districtDigest===row.sha256;
      action.disabled=busy;action.dataset.installed=String(installed);
      action.textContent=(installed?(places?say('حذف البحث','Delete places'):say('استخدم الطرق','Use roads')):
       (places?say('تنزيل البحث','Get places'):packs.has(row.id)?say('تحديث الطرق','Update roads'):say('تنزيل الطرق','Get roads')))+' · '+Math.ceil(row.bytes/1024)+' KB';
     };
     renderers.push(render);action.disabled=true;
     (places?districtSearch.restore(row):regionsReady).catch(()=>{note.textContent=say('أعد تنزيل الحزمة','Download again')}).finally(render);
    }
    item.append(note);
   }
   syncDistricts=()=>renderers.forEach(f=>f());
  }

  const tripOffer=doc.createElement('section'),tripControls=doc.createElement('div'),tripTitle=doc.createElement('strong');
  const tripCoverage=doc.createElement('select'),tripInfo=doc.createElement('p'),tripMeter=doc.createElement('progress');
  tripOffer.className='tabloh-trip-download';tripOffer.hidden=true;tripOffer.setAttribute('aria-label',say('حزمة الرحلة بدون نت','Offline trip package'));
  tripCoverage.setAttribute('aria-label',say('تغطية الطرق المحمّلة','Downloaded road coverage'));
  for(const [id,ar,english] of [['economy','اقتصادية','Economy'],['balanced','متوازنة','Balanced'],['extended','موسعة','Extended']]){
   const option=doc.createElement('option');option.value=id;option.textContent=say(ar,english);tripCoverage.append(option);
  }
  tripCoverage.value='balanced';
  tripTitle.textContent=say('تنزيل منطقة الرحلة','Download trip area');
  tripInfo.setAttribute('role','status');tripMeter.max=100;tripMeter.hidden=true;tripMeter.setAttribute('aria-label',say('تقدم تنزيل حزمة الخرائط','Map package download progress'));tripControls.append(tripInfo);tripOffer.append(tripTitle,tripControls);
  const tripDownload=button(say('تنزيل طرق الرحلة','Download trip roads'),()=>void downloadTrip(),tripControls);
  const tripStart=button(say('كمّل أونلاين','Continue online'),beginGuidance,tripControls);
  const tripDismiss=button(say('إغلاق','Dismiss'),()=>{dismissedOffer=routeRevision;refreshTripOffer()},tripControls);
  tripDismiss.textContent='×';tripDismiss.className='tabloh-trip-dismiss';
  tripDismiss.setAttribute('aria-label',say('إغلاق تنويه تنزيل الخريطة','Dismiss'));
  guidance.append(tripOffer);
  const offlineLauncher=button(say('ملاحة أوفلاين','Offline navigation'),()=>void openTripDownloads(),mapTools);
  offlineLauncher.className='tabloh-trip-offline-launcher';offlineLauncher.hidden=true;
  iconAction(offlineLauncher,'<path d="M12 3v11m-4-4 4 4 4-4M5 16v4h14v-4"/>');
  offlineLauncher.setAttribute('aria-haspopup','dialog');offlineLauncher.setAttribute('aria-controls','tablohTripOfflineDialog');
  const offlineDialog=doc.createElement('dialog'),offlineHead=doc.createElement('header'),offlineTitle=doc.createElement('h2');
  offlineDialog.id='tablohTripOfflineDialog';offlineDialog.className='tabloh-nav-settings-dialog tabloh-trip-offline-dialog';
  offlineTitle.id='tablohTripOfflineTitle';offlineTitle.textContent=say('ملاحة أوفلاين للرحلة','Offline navigation for this trip');
  offlineDialog.setAttribute('aria-labelledby',offlineTitle.id);
  offlineHead.className='cockpit-dialog-heading';offlineHead.append(offlineTitle);
  const closeOffline=button(say('إغلاق','Close'),()=>offlineDialog.close(),offlineHead);
  const offlineHelp=doc.createElement('p'),offlineList=doc.createElement('div'),offlineMessage=doc.createElement('p'),offlineTotal=doc.createElement('p'),offlineActions=doc.createElement('div');
  offlineHelp.textContent=say('اختار اللي تحتاجه. التطبيق هينزّل حزم المناطق الموجودة، مش ملف مخصوص لخط الرحلة.','Choose what you need. Downloads use existing regional packages, not a custom file along the route.');
  offlineMessage.setAttribute('role','status');offlineActions.className='tabloh-trip-offline-actions';
  offlineDialog.append(offlineHead,offlineHelp,offlineList,offlineMessage,offlineTotal,offlineActions);
  const offlineVerify=button(say('تحقّق من التوفر','Check availability'),()=>void verifyTripDownloads(),offlineActions);
  const offlineDownload=button(say('تنزيل المختار','Download selection'),()=>void startTripDownloads(),offlineActions);
  const offlinePause=button(say('إيقاف مؤقت','Pause'),()=>{if(safe()&&offlineJob){offlineJob.paused=true;
   if(offlineJob.kind==='background')void nativeTrip.pauseSelection().catch(()=>{});
   else if(offlineJob.kind==='graph')void nativeTrip.pauseGraph().catch(()=>{});else downloadController?.abort();}},offlineActions);
  doc.body.append(offlineDialog);
  let offlineDraft=null,offlineJob=null;
  offlineDialog.addEventListener('close',()=>{offlineDraft=null;resizeMap();if(!offlineLauncher.hidden)offlineLauncher.focus({preventScroll:true})});
  if(root.MutationObserver)new root.MutationObserver(()=>{if(!safe()&&offlineDialog.open)offlineDialog.close()}).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  const tripDownloadAllowed=()=>!!(nativeTrip&&route&&!guiding&&!savedRouteOnly&&!offlineMode&&safe());
  const tripDownloadMB=bytes=>Number.isFinite(bytes)?formatPackageBytes.format(bytes/1000000)+' MB':'';
  const tripRemaining=row=>Math.max(0,row.bytes-(row.received||0));
  function displayTripDownloads(draft=offlineDraft){
   if(!draft||draft!==offlineDraft)return;
   offlineList.replaceChildren();
   for(const [kind,ar,enName,whyAr,whyEn] of [
    ['map','خرائط العرض','Map display','عرض الشوارع من غير نت.','Show streets offline.'],
    ['graph','بيانات حساب الطريق','Route calculation data','حساب طريق جديد أو إعادة الحساب داخل التغطية.','Calculate a new route or reroute within coverage.']]){
    const section=doc.createElement('section'),heading=doc.createElement('h3'),help=doc.createElement('p');
    heading.textContent=say(ar,enName);help.textContent=say(whyAr,whyEn);section.append(heading,help);offlineList.append(section);
    const rows=draft.rows.filter(row=>row.kind===kind);
    if(!rows.length){const empty=doc.createElement('p');empty.textContent=draft.loading?say('جارٍ قراءة الحزم…','Reading packages…'):say('مفيش حزمة مطابقة مؤكدة هنا.','No matching package could be identified.');section.append(empty);}
    for(const row of rows){
     const line=doc.createElement('label'),check=doc.createElement('input'),details=doc.createElement('span'),name=doc.createElement('strong'),size=doc.createElement('small'),state=doc.createElement('small');
     line.className='tabloh-trip-offline-row';line.dataset.packageState=row.status;check.type='checkbox';check.checked=draft.selected.has(row.id);
     check.disabled=!!offlineJob||draft.checking||row.status!=='available'||isOffline();
     check.onchange=()=>{if(check.checked)draft.selected.add(row.id);else draft.selected.delete(row.id);syncTripDownloadTotal(draft)};
     name.textContent=cleanName(row.name||row.id,90);
     size.textContent=[say('متبقي للتنزيل','Still to download')+': '+tripDownloadMB(tripRemaining(row)),say('بعد التثبيت','After installation')+': '+tripDownloadMB(row.installedBytes)].join(' · ');
     state.textContent=({installed:say('متثبّتة بالفعل','Already installed'),available:say('متاحة للتنزيل','Available'),unavailable:say('الملفات غير متاحة حاليًا','Files unavailable'),unknown:say('تعذّر التحقق؛ حاول تاني','Could not verify; try again'),listed:say('تحقّق من التوفر الأول','Check availability first')})[row.status];
     details.append(name,size,state);line.append(check,details);section.append(line);
    }
   }
   offlineVerify.disabled=!!offlineJob||draft.loading||draft.checking||isOffline()||!draft.rows.some(r=>['listed','unknown','unavailable'].includes(r.status));
   offlinePause.hidden=!offlineJob||offlineJob.draft!==draft;
   syncTripDownloadTotal(draft);
  }
  function syncTripDownloadTotal(draft){
   const selection=draft.rows.filter(row=>row.status==='available'&&draft.selected.has(row.id));
   const total=selection.reduce((sum,row)=>sum+tripRemaining(row),0);
   // Conservative peak: previously installed selections, then the active extraction.
   let space=0,previous=0;
   for(const row of selection){space=Math.max(space,previous+(row.requiredBytes||tripRemaining(row)+row.installedBytes+8*1024*1024));previous+=row.installedBytes}
   offlineTotal.textContent=selection.length?say('التنزيل','Download')+': '+tripDownloadMB(total)+' · '+say('مساحة فاضية تقديرية','Estimated free space needed')+': '+tripDownloadMB(space):'';
   offlineDownload.disabled=!selection.length||!!offlineJob||!!nativeTrip?.info?.transferState||draft.checking||isOffline()||!tripDownloadAllowed()||draft.revision!==routeRevision;
  }
  async function openTripDownloads(){
   if(!tripDownloadAllowed()||offlineDialog.open)return;
   if(offlineJob?.draft.revision===routeRevision){offlineDraft=offlineJob.draft;offlineDialog.showModal();resizeMap();displayTripDownloads();return}
   const draft={revision:routeRevision,rows:[],selected:new Set(),loading:true,checking:false};
   offlineDraft=draft;offlineMessage.textContent='';offlineDialog.showModal();closeOffline.focus({preventScroll:true});resizeMap();displayTripDownloads(draft);
   try{
    const graph=await nativeTrip.graphCatalog();
    if(offlineDraft!==draft||draft.revision!==routeRevision)return;
    const result=root.TablohNativeTrip.tripDownloads(nativeTrip.packages,graph.packages,route.geometry.coordinates,nativeTrip.governorateBoundaries);
    draft.rows=[...result.maps.map(m=>({...m,kind:'map'})),...(result.road?[{...result.road,kind:'graph'}]:[])].map(m=>({...m,status:m.installed?'installed':'listed'}));
    if(!result.complete)offlineMessage.textContent=say('مش كل أجزاء المسار اتطابقت مع مناطق الخريطة.','Some parts of the route could not be matched to map regions.');
    else if(graph.busy||nativeTrip.info?.transferState||nativeTrip.packages.some(p=>p.downloading))offlineMessage.textContent=say('فيه تنزيل شغّال. استنى ما يخلص.','A transfer is running. Wait for it to finish.');
   }catch{if(offlineDraft===draft)offlineMessage.textContent=say('تعذّر قراءة الحزم. اقفل النافذة وافتحها تاني.','Could not read packages. Close and reopen this panel.')}
   finally{draft.loading=false;displayTripDownloads(draft)}
  }
  async function verifyTripDownloads(){
   const draft=offlineDraft;
   if(!draft||draft.checking||offlineJob||!tripDownloadAllowed()||isOffline()||draft.revision!==routeRevision)return;
   draft.checking=true;displayTripDownloads(draft);offlineMessage.textContent=say('جارٍ التحقق من توفر الملفات…','Checking file availability…');
   try{
    for(const row of draft.rows){
     if(offlineDraft!==draft||draft.revision!==routeRevision||!tripDownloadAllowed()||isOffline())return;
     if(row.status==='installed'||row.status==='available')continue;
     try{const result=row.kind==='map'?await nativeTrip.checkAvailability(row):
      (await nativeTrip.checkDataAvailability({kind:'graph',id:row.id})).state;
      row.status=result===true||result==='available'?'available':result===false||result==='unavailable'?'unavailable':'unknown';
     }catch{row.status='unknown'}
    }
   }finally{draft.checking=false;if(offlineDraft===draft){offlineMessage.textContent=say('اختار الحزم المتاحة للتنزيل.','Select the available packages to download.');displayTripDownloads(draft)}}
  }
  async function startTripDownloads(){
   const draft=offlineDraft;
   if(!draft||offlineJob||draft.checking||!tripDownloadAllowed()||isOffline()||downloadController||draft.revision!==routeRevision)return;
   const rows=draft.rows.filter(r=>r.status==='available'&&draft.selected.has(r.id));if(!rows.length)return;
   const job={draft,kind:null,paused:false};offlineJob=job;displayTripDownloads(draft);let complete=0;
   try{
    if(nativeTrip.backgroundDownloads){
     job.kind='background';
     if(offlineDraft===draft)offlineMessage.textContent=say('التنزيل في الخلفية. تابعه من الإشعارات أو صفحة خرائط دون إنترنت.','Downloading in the background. Check Android notifications or Offline maps.');
     await nativeTrip.downloadSelection(rows);
     complete=rows.length;
     rows.forEach(row=>{row.status='installed';row.received=row.bytes;draft.selected.delete(row.id)});
     resizeMap();
    }else for(const row of rows){
     if(job.paused||isOffline()||!safe()||guiding||draft.revision!==routeRevision)break;
     job.kind=row.kind;
     if(offlineDraft===draft)offlineMessage.textContent=say('جارٍ تنزيل ','Downloading ')+cleanName(row.name||row.id,90);
     if(row.kind==='map'){
      const done=await downloadRegion({id:row.id,nativeTrip:true,profile:row.profile},msg=>{if(offlineDraft===draft)offlineMessage.textContent=msg;});
      if(!done)break;
     }else{
      try{await nativeTrip.downloadGraph(row.id);await nativeTrip.graphCatalog()}catch{break}
     }
     row.status='installed';row.received=row.bytes;draft.selected.delete(row.id);complete++;
    }
   }catch(error){
    if(job.kind==='background'){
     // A paused or failed batch may already have installed some of its selections.
     const graphs=await nativeTrip.graphCatalog().catch(()=>({packages:[]}));
     for(const row of rows){
      const data=row.kind==='map'?nativeTrip.packageInfo(row.id)?.profiles[row.profile]:graphs.packages.find(p=>p.id===row.id);
      if(data?.installed){row.status='installed';draft.selected.delete(row.id)}
      if(Number.isFinite(data?.received))row.received=data.received;
     }
     job.insufficient=error.message==='insufficient-trip-storage';
    }
   }finally{
    offlineJob=null;
    if(offlineDraft===draft){
     offlineMessage.textContent=complete===rows.length?say('تم تنزيل الحزم المختارة.','Selected packages downloaded.'):
      job.insufficient?say('المساحة مش كفاية. فضّي مساحة وحاول تاني.','Not enough storage. Free up space and retry.'):
      job.paused?say('التنزيل اتوقف مؤقتًا. تقدر تكمّل من الأجزاء المحفوظة.','Paused. Resume using the retained partial files.'):
      say('التنزيل ما اكتملش. تقدر تحاول تاني؛ الأجزاء المحفوظة مش بتتنزّل من الأول.','Download incomplete. Retry to resume retained partial files.');
     displayTripDownloads(draft);
    }
   }
  }
  root.addEventListener('online',()=>displayTripDownloads());root.addEventListener('offline',()=>displayTripDownloads());
  let downloadController=null,dismissedOffer=-1,transferRow=null,transferProgress=null,transferMessage='',autoDownload=false,autoTransfer=false,autoTried='',offlineRerouteBlocked=false,tripCoverageReady=false,displayedTripPack=null,viewMapPack=null;
  try{autoDownload=root.localStorage?.getItem(AUTO_TRIP_KEY)==='true'}catch{}
  const isOffline=()=>root.navigator?.onLine===false;
  const nativeTrip=root.TablohNativeTrip?.connect(root.Capacitor,()=>{
   refreshTripOffer();refreshNativeTripSettings();if(guiding)updateProgress(false);maybeDownloadTrip();
  });
  const governorateTracker=root.TablohNativeTrip?.governorateTracker?.();
  let automaticGovernorate=null,lastBoundaryCatalog=null;
  function syncGovernorate(fix,force=false){
   if(!governorateTracker||!nativeTrip||viewMapPack||displayedTripPack||!(offlineMode||savedRouteOnly||isOffline())){
    governorateTracker?.reset();lastBoundaryCatalog=null;
    if(automaticGovernorate){automaticGovernorate=null;resizeMap();}
    return;
   }
   if(!fix||fix.approximatePermission||!Number.isFinite(fix.accuracy)||fix.accuracy>50)return;
   const polygons=nativeTrip.governorateBoundaries;
   const catalogChanged=polygons!==lastBoundaryCatalog;
   lastBoundaryCatalog=polygons;
   const removed=automaticGovernorate&&!nativeTrip.packageInfo(automaticGovernorate.id)?.profiles?.balanced?.mapInstalled;
   const next=governorateTracker.update(nativeTrip.packages,fix.point,fix.timestamp,force||catalogChanged||!!removed,polygons);
   if(next?.id!==automaticGovernorate?.id){automaticGovernorate=next;resizeMap();}
  }
  const nativeTripSettings=doc.createElement('section'),nativeTripStatus=doc.createElement('p');
  let nativeTripWifi=null;
  const packageFiles=doc.createElement('p'),packageStorage=doc.createElement('p'),packageCoverageDetail=doc.createElement('p');
  let previousCoverageRows=null,packageCoverage=null;
  let regionProfile,regionPackage;
  let areaPick=null,areaPoints=null,areaResult='',areaUncovered=false;
  function coveringAreaOffers(){
   if(!areaPoints||!nativeTrip)return [];
   if(typeof nativeTrip.planOptions==='function')return nativeTrip.planOptions(areaPoints,0);
   const match=nativeTrip.plan(areaPoints,0);return match?[match]:[];
  }
  function clearAreaFilter(){areaPoints=null;areaResult='';areaUncovered=false;}
  const noPackages=doc.createElement('p');
  noPackages.dataset.offlineCatalog='status';noPackages.setAttribute('role','status');
  const noPackagesLabel=say('مفيش حزم خريطة وطرق متاحة للتنزيل هنا دلوقتي.','No map and road packages are available to download here.');
  const loadingPackagesLabel=say('جارٍ قراءة حزم الخرائط والطرق…','Reading available map and road packages…');
  noPackages.textContent=nativeTrip?loadingPackagesLabel:noPackagesLabel;
  regions.insertBefore(noPackages,legacyRegions);
  const retryPackages=nativeTrip?button(say('حاول تفتح قائمة الحزم تاني','Retry package list'),()=>{
   if(!safe())return;
   nativeTrip.retryCatalog?.();refreshNativeTripSettings();
  },regions):null;
  if(retryPackages){retryPackages.hidden=true;regions.insertBefore(retryPackages,legacyRegions);}
  const areaNote=doc.createElement('p');areaNote.setAttribute('role','status');areaNote.hidden=true;
  const chooseArea=nativeTrip?button(say('حدد منطقة من الخريطة','Choose an area on the map'),()=>{
   if(!safe()||guiding)return;
   areaPick={first:null};clearAreaFilter();
   if(settingsDialog.open)settingsDialog.close();
   openBigMap();setRouteChoicesOpen(false);refreshTripOffer();
   setText(status,say('اضغط على أول ركن من المنطقة. زر الرجوع يلغي الاختيار.','Tap the first corner. Back cancels the selection.'));
  },nativeTripSettings):null;
  const clearArea=nativeTrip?button(say('عرض الحزم المتاحة','Show available packages'),()=>{
   clearAreaFilter();refreshNativeTripSettings();
  },nativeTripSettings):null;
  if(nativeTrip){
   const auto=doc.createElement('input'),autoLabel=doc.createElement('label');
   auto.type='checkbox';auto.checked=autoDownload;
   auto.setAttribute('aria-label',say('تنزيل حزمة الرحلة تلقائيًا عبر Wi‑Fi فقط','Auto-download trip package over Wi-Fi only'));
   auto.onchange=()=>{
    if(!safe()){auto.checked=autoDownload;return;}
    autoDownload=auto.checked;autoTried='';
    try{root.localStorage?.setItem(AUTO_TRIP_KEY,String(autoDownload))}catch{}
    if(!autoDownload)pauseAutoTrip();else maybeDownloadTrip();
   };
   autoLabel.append(auto,say('تنزيل حزمة الرحلة تلقائيًا عبر Wi‑Fi فقط','Auto-download trip package over Wi‑Fi only'));

   nativeTripSettings.hidden=true;
   nativeTripSettings.className='tabloh-offline-kind';nativeTripSettings.dataset.offlineKind='map';
   const name=doc.createElement('h4');name.textContent=say('١. عرض الخريطة بدون نت','1. Offline map display');
   const purpose=doc.createElement('p');purpose.textContent=say('خريطة المحافظة للرسم فقط. البحث وحساب الطريق ليهم تنزيلات مستقلة.','Governorate maps provide display only; offline search and route calculation have separate downloads.');
   regionPackage=doc.createElement('select');
   regionPackage.setAttribute('aria-label',say('اختيار حزمة الخرائط والطرق','Choose map and road package'));
   const refreshAreaSelection=()=>refreshNativeTripSettings();
   regionPackage.onchange=refreshAreaSelection;
   nativeTripStatus.setAttribute('role','status');
   const wifi=nativeTripWifi=doc.createElement('input'),label=doc.createElement('label');
   wifi.type='checkbox';wifi.checked=nativeTrip.wifiOnly;
   wifi.onchange=()=>nativeTrip.setWifiOnly(wifi.checked);
   label.append(wifi,say('التنزيل عبر Wi-Fi فقط','Download over Wi-Fi only'));
   regionProfile=tripCoverage.cloneNode(true);
   regionProfile.value='balanced';
   regionProfile.setAttribute('aria-label',say('تغطية حزمة الخرائط','Map package coverage'));
   regionProfile.onchange=refreshAreaSelection;
   nativeTripSettings.append(name,purpose,regionPackage,regionProfile,nativeTripStatus,packageFiles,packageStorage,packageCoverageDetail,tripMeter,label,autoLabel,areaNote);
   regions.insertBefore(nativeTripSettings,legacyRegions);
  }
  // Publisher metadata is independent of the download queue. Install is always a second explicit action.
  if(nativeTrip){
   const details=doc.createElement('details'),title=doc.createElement('summary'),body=doc.createElement('div'),status=doc.createElement('p');
   const toggle=doc.createElement('input'),label=doc.createElement('label'),offers=doc.createElement('ul');
   details.className='tabloh-offline-kind';details.dataset.offlineKind='updates';
   title.textContent=say('تحديثات الحزم المثبّتة','Installed pack updates');toggle.type='checkbox';toggle.disabled=true;
   label.append(toggle,say('فحص أسبوعي وإشعار لو فيه إصدار جديد','Check weekly and notify on a new release'));
   status.setAttribute('role','status');
   const kind={map:say('خريطة','Map'),search:say('بحث','Search'),graph:say('حساب الطرق','Routing')};
   let loading=false,current=null;
   const run=async(manual)=>{
    if(loading||guiding||!safe()||doc.hidden)return;
    loading=true;check.disabled=true;
    if(manual)status.textContent=say('بنفحص معلومات الإصدارات بس…','Checking release metadata only…');
    try{
     const result=await (manual?nativeTrip.checkOfflineUpdates():nativeTrip.offlineUpdates());
     if(!details.open||guiding||!safe()||doc.hidden)return;
     toggle.checked=result?.enabled===true;toggle.disabled=false;
     current=result;
     const rows=Array.isArray(result?.packages)?result.packages:[];
     offers.replaceChildren();
     for(const row of rows.slice(0,64)){
      if(!kind[row?.kind]||typeof row.name!=='string'||typeof row.key!=='string'||!Number.isSafeInteger(row.downloadBytes)||row.downloadBytes<1)continue;
      const item=doc.createElement('li'),heading=doc.createElement('strong'),note=doc.createElement('p');
      heading.textContent=kind[row.kind]+' · '+row.name+' · '+formatPackageBytes.format(row.downloadBytes/1000000)+' MB';
      note.textContent=typeof row.reason==='string'&&row.reason.trim()?row.reason:say('الناشر ما وضّحش سبب التحديث.','No release notes from the publisher.');
      item.append(heading,note);
      if(row.targetId){
       button(say('تنزيل التحديث','Download update'),async()=>{
        if(guiding||!safe()||doc.hidden||loading||isOffline())return;
        if(!root.confirm(say('تنزّل التحديث؟ الحزمة القديمة هتفضل محفوظة لحد ما تتأكد من الجديدة.','Download the update? Your old pack remains on the device.')))return;
        if(guiding||!safe()||doc.hidden)return;
        loading=true;check.disabled=true;
        try{await nativeTrip.downloadOfflineUpdate(row.key);status.textContent=say('التحديث في طابور التنزيلات.','Update queued for download.');}
        catch{status.textContent=say('تعذّر بدء التحديث. راجع التنزيلات الحالية وحاول تاني.','Could not queue the update. Check transfers and retry.');}
        finally{loading=false;check.disabled=false}
       },item);
      }else{
       const hint=doc.createElement('small');hint.textContent=say('الإصدار ده محتاج فهرس حزم متوافق قبل التنزيل. النسخة المحفوظة لسه شغالة.','This release needs a compatible package catalog before it can download. Your installed pack is unchanged.');item.append(hint);
      }
      offers.append(item);
     }
     const messages={busy:say('فيه فحص شغّال بالفعل.','A check is already running.'),
      'no-installed':say('مفيش حزم مثبّتة للفحص.','No installed packs to check.'),
      unpublished:say('الناشر لسه ما نشرش قائمة التحديثات. التنزيلات الحالية شغالة عادي.','The publisher has not posted an update index yet. Existing downloads are unchanged.')};
     status.textContent=messages[result?.status]||(rows.length?say('راجع حجم وسبب كل تحديث. مفيش تنزيل تلقائي.','Review each update size and reason. Nothing downloads automatically.'):result?.checkedAt?say('مفيش تحديث ظاهر للحزم المثبّتة.','No update listed for installed packs.'):say('لسه مفيش نتيجة فحص.','No check result yet.'));
    }catch{if(details.open)status.textContent=say('تعذّر التحقق من التحديثات دلوقتي.','Could not check for updates right now.');}
    finally{loading=false;check.disabled=false}
   };
   toggle.onchange=async()=>{
    if(guiding||!safe()||doc.hidden){toggle.checked=current?.enabled===true;return;}
    toggle.disabled=true;
    try{await nativeTrip.setOfflineUpdateChecks(toggle.checked);if(current)current.enabled=toggle.checked;}
    catch{toggle.checked=current?.enabled===true;}
    finally{toggle.disabled=false}
   };
   const check=button(say('افحص دلوقتي','Check now'),()=>void run(true),body);
   body.append(label,status,offers);details.append(title,body);
   details.addEventListener('toggle',()=>{if(details.open)void run(false)});
   regions.append(details);
   if(new URLSearchParams(root.location?.search||'').get('packUpdates')==='1')details.open=true;
  }
  // Search indexes and routing graphs have independent publication and storage states.
  function independentDataPanel(kind){
   if(!nativeTrip)return;
   const graph=kind==='graph',catalog=()=>graph?nativeTrip.graphCatalog():nativeTrip.searchCatalog();
   const download=id=>graph?nativeTrip.downloadGraph(id):nativeTrip.downloadSearch(id);
   const pause=()=>graph?nativeTrip.pauseGraph():nativeTrip.pauseSearch();
   const remove=id=>graph?nativeTrip.removeGraph(id):nativeTrip.removeSearch(id);
   const panel=doc.createElement('details'),heading=doc.createElement('summary'),purpose=doc.createElement('p');
   const choice=doc.createElement('select'),notice=doc.createElement('p'),sizes=doc.createElement('p'),actions=doc.createElement('div');
   const group=graph?say('٣. حساب الطريق بدون نت','3. Offline route calculation'):say('٢. البحث عن الأماكن بدون نت','2. Offline place search');
   panel.className='tabloh-offline-kind';panel.dataset.offlineKind=kind;heading.textContent=group;
   purpose.textContent=graph?say('حزم الطرق لحساب المسارات وإعادة الحساب. مش بتعرض خريطة أو نتائج بحث.','Road data calculates routes and detours; it does not display a map or search places.'):say('فهرس الأماكن والعناوين حسب المحافظة. مش بيعرض خريطة أو بيحسب الطريق.','A governorate’s index finds places and addresses; it does not draw maps or calculate routes.');
   choice.setAttribute('aria-label',group);notice.setAttribute('role','status');sizes.className='tabloh-offline-sizes';actions.className='tabloh-nav-tools';
   panel.append(heading,purpose,choice,notice,sizes,actions);
   let rows=[],busy=false,working=false,poll=null,backgroundPoll=null,sequence=0,phase='idle',verifying='',failure='',transferState='';
   const checked=new Map(),choose=()=>rows.find(p=>p.id===choice.value);
   const size=amount=>Number.isSafeInteger(amount)&&amount>0?formatPackageBytes.format(amount/1000000)+' MB':'';
   const activeState=item=>item?.installed===true?'installed':!item?'none':isOffline()?'offline':
    verifying===item.id?'checking':checked.get(item.id)||'listed';
   const show=()=>{
    const item=choose(),state=activeState(item);
    choice.hidden=!rows.length;choice.disabled=busy||working;
    verify.hidden=!item||state==='installed'||busy;verify.disabled=working||!!verifying||state==='offline';
    retry.hidden=!['error','empty'].includes(phase);retry.disabled=working||phase==='loading';
    getData.hidden=state!=='available'||busy;getData.disabled=working||!safe()||guiding;
    removeData.hidden=!item||(!item.installed&&!item.received)||busy;removeData.disabled=working||!safe()||guiding;
    pauseData.hidden=!busy&&!working;
    const stateCopy={
     installed:say('محفّظة على الجهاز','Installed on this device'),
     available:say('متاحة للتنزيل • الفحص المبدئي نجح','Available to download • initial check passed'),
     unavailable:say('الملفات غير متاحة للتنزيل حاليًا','Files unavailable to download'),
     unknown:say('تعذّر التحقق من الملفات. جرّب تاني.','Could not verify the files. Try again.'),
     listed:say('مدرجة في الفهرس؛ تحقّق من الملفات الأول.','Listed in the catalog; verify the files first.'),
     checking:say('جارٍ التحقق من ملفات الحزمة…','Checking package files…'),
     offline:say('اتصل بالنت للتحقق أو التنزيل.','Connect to verify or download.'),
     none:phase==='idle'||phase==='loading'?say('جارٍ قراءة قائمة الحزم…','Reading packages…'):
      phase==='error'?say('تعذّر قراءة قائمة الحزم.','Could not read the package list.'):
      phase==='empty'?say('مفيش حزم مدرجة في النسخة دي.','No packages are listed in this build.'):
      say('اختار حزمة عشان تشوف حالتها وحجمها.','Choose a package to see its status and size.')
    };
    notice.dataset.packageState=state==='none'?phase:state;
    setText(notice,failure||((busy||working)?(transferState==='waiting'?say('التنزيل في الانتظار؛ هيكمل لما الاتصال يبقى متاح.','Download waiting; it will continue when the connection allows.'):
     transferState==='running'?say('جارٍ التنزيل في الخلفية…','Downloading in the background…'):say('جارٍ تنفيذ العملية…','Operation in progress…')):stateCopy[state]));
    const amounts=[];
    if(size(item?.bytes))amounts.push(say('التنزيل','Download')+': '+size(item.bytes));
    if(size(item?.installedBytes))amounts.push((item.installed?say('المحفوظ على الجهاز','Stored on device'):say('بعد التثبيت','After installation'))+': '+size(item.installedBytes));
    if(!item?.installed&&size(item?.received))amounts.push(say('تنزيل جزئي','Partial download')+': '+size(item.received));
    if(state==='available')amounts.push(say('بيتم التحقق من سلامة كل الملفات وقت التثبيت.','All files are checked for integrity during installation.'));
   setText(sizes,amounts.join(' · '));sizes.hidden=!amounts.length;
   };
   async function refresh(){
    const mark=++sequence;
    if(!rows.length){phase='loading';show()}
    try{
     const data=await catalog();if(mark!==sequence)return;
     rows=data.packages;busy=data.busy;transferState=data.transferState;phase=rows.length?'ready':'empty';
     clearTimeout(backgroundPoll);
     if(transferState&&settingsDialog.open&&!working&&!doc.hidden)backgroundPoll=setTimeout(()=>void refresh(),2000);
     const selected=choice.value||rows.find(item=>item.downloading)?.id,empty=doc.createElement('option');empty.value='';empty.textContent=say('اختار حزمة','Choose a package');
     choice.replaceChildren(empty);
     for(const item of rows){
      const option=doc.createElement('option');option.value=item.id;
      option.textContent=cleanName(item.name,90)+(item.installed?say(' • محفوظة',' • installed'):'');choice.append(option);
     }
     choice.value=rows.some(item=>item.id===selected)?selected:'';show();
    }catch{if(mark===sequence){phase='error';if(!working)rows=[];show()}}
   }
   async function verifyFiles(){
    const item=choose();if(!safe()||guiding||!item||item.installed||working||busy||verifying||isOffline())return;
    failure='';verifying=item.id;show();
    try{
     const result=await nativeTrip.checkDataAvailability?.({kind,id:item.id});
     checked.set(item.id,['available','unavailable'].includes(result?.state)?result.state:'unknown');
    }catch{checked.set(item.id,'unknown')}
    finally{verifying='';show()}
   }
   async function act(action,isDownload){
    const item=choose();if(!safe()||guiding||working||busy||!item||
     (isDownload&&(item.installed||activeState(item)!=='available')))return;
    failure='';working=true;show();poll=setInterval(()=>void refresh(),750);
    let failed='';
    try{await action(item.id)}catch(error){failed=error?.message||'offline-download-incomplete'}
    finally{
     clearInterval(poll);poll=null;working=false;
     if(failed){
      if(failed==='data-download-paused')failure=say('متوقف مؤقتًا. تقدر تستأنف بعدين.','Paused. You can resume later.');
      else if(failed==='insufficient-trip-storage')failure=say('المساحة مش كفاية.','Not enough storage.');
      else if(failed==='trip-download-in-progress')failure=say('فيه تنزيل شغّال بالفعل.','A download is already in progress.');
      else{checked.delete(item.id);failure=say('لم تكتمل العملية؛ راجع الاتصال وحاول تاني.','Operation incomplete. Check the connection and try again.')}
     }
     await refresh();show();
    }
   }
   const verify=button(say('تحقّق من التوفر','Verify availability'),()=>void verifyFiles(),actions);
   const retry=button(say('إعادة قراءة القائمة','Retry list'),()=>{failure='';void refresh()},actions);
   const getData=button(graph?say('تنزيل حزمة الطرق','Download road group'):say('تنزيل بيانات البحث','Download search data'),()=>void act(download,true),actions);
   const pauseData=button(say('إيقاف مؤقت','Pause'),()=>{if(safe())void pause().catch(()=>{})},actions);
   const removeData=button(graph?say('حذف حزمة الطرق','Delete road group'):say('حذف بيانات البحث','Delete search data'),()=>{
    if(safe()&&!guiding&&root.confirm(say('تحذف البيانات المحمّلة؟','Delete downloaded data?')))void act(remove,false)
   },actions);
   choice.onchange=()=>{failure='';show()};
   panel.addEventListener('toggle',()=>{if(panel.open&&!working)void refresh()});
   root.addEventListener('online',show);root.addEventListener('offline',show);
   show();regions.insertBefore(panel,legacyRegions);
  }
  independentDataPanel('search');independentDataPanel('graph');
  const verifyMapPackage=nativeTrip?button(say('تحقّق من توفر الخريطة','Verify map availability'),()=>{
   if(!safe()||guiding||!regionPackage.value||isOffline())return;
   tripAvailability({state:'available',region:{id:regionPackage.value,nativeTrip:true,profile:regionProfile.value}},{force:true});
   refreshNativeTripSettings();
  },nativeTripSettings):null;
  const nativeTripDownload=nativeTrip?button(say('تنزيل','Download'),async()=>{
   const chosen=nativeTrip.packageInfo?.(regionPackage.value)||nativeTrip.packages?.find(pack=>pack.id===regionPackage.value);
   const profile=regionProfile.value;
   if(!safe()||areaUncovered||downloadController||!chosen||areaPoints&&!coveringAreaOffers().some(o=>o.region.id===chosen.id&&o.region.profile===profile)||tripAvailability({state:'available',region:{id:chosen.id,nativeTrip:true,profile}},{probe:false})!=='available')return;
   await downloadRegion({id:chosen.id,nativeTrip:true,profile});
   refreshNativeTripSettings();refreshTripOffer();
  },nativeTripSettings):null;
  const viewGovernorate=nativeTrip?button(say('عرض خريطة المحافظة بدون نت','View offline governorate map'),()=>{
   if(!safe()||guiding||downloadController)return;
   const pack=nativeTrip.packageInfo(regionPackage.value),profile=regionProfile.value;
   if(pack?.mapOnly!==true||pack.profiles[profile]?.mapInstalled!==true)return;
   if(!nativeMap){setText(nativeTripStatus,say('افتح الخريطة بمحرك MapLibre الأصلي أولًا.','Open the native MapLibre map first.'));return;}
   invalidateRoute();viewMapPack={id:pack.id,profile};
   settingsDialog.close();openBigMap();resizeMap();
   const bounds=pack.profiles[profile].bounds;
   if(Array.isArray(bounds)&&bounds.length===4&&bounds.every(Number.isFinite))map?.setView?.([(bounds[1]+bounds[3])/2,(bounds[0]+bounds[2])/2],9,{animate:false});
   setText(status,say('خريطة محمّلة فقط • لا تتضمن طرق التوجيه.','Downloaded map only • routing data not included.'));
  },nativeTripSettings):null;
  const closeGovernorate=nativeTrip?button(say('العودة للخريطة العادية','Return to standard map'),()=>{
   if(!safe()||guiding)return;viewMapPack=null;syncGovernorate(freshMapFix(),true);resizeMap();refreshNativeTripSettings();
  },nativeTripSettings):null;
  const nativeTripPause=nativeTrip?button(say('إيقاف مؤقت','Pause'),()=>{
   if(downloadController)downloadController.abort();else void nativeTrip.pause().catch(()=>{});
  },nativeTripSettings):null;
  const nativeTripDelete=nativeTrip?button(say('حذف الحزمة','Delete package'),async()=>{
   if(!safe()||guiding||downloadController||nativeTripDelete.disabled||
    !root.confirm(say('تحذف الخريطة والطرق من الجهاز؟','Delete this map and its roads from the device?')))return;
   nativeTripDelete.disabled=true;
   try{if(viewMapPack?.id===regionPackage.value){viewMapPack=null;resizeMap()}await nativeTrip.remove(regionPackage.value);transferMessage='';refreshNativeTripSettings();refreshTripOffer();}
   catch{setText(nativeTripStatus,say('تعذّر حذف الحزمة.','Could not delete the package.'));}
   finally{nativeTripDelete.disabled=false;}
  },nativeTripSettings):null;
  function refreshNativeTripSettings(){
   if(!nativeTrip)return;
   const catalogFailed=nativeTrip.catalogState==='error';
   retryPackages.hidden=!catalogFailed;
   if(!nativeTrip.info){
    nativeTripSettings.hidden=true;noPackages.hidden=false;
    setText(noPackages,catalogFailed?say('ما قدرناش نقرأ قائمة حزم الخرائط والطرق.','Could not read the map and road package list.'):loadingPackagesLabel);
    return;
   }
   const packages=nativeTrip.packages||[];
   if(nativeTripWifi)nativeTripWifi.disabled=!!nativeTrip.info?.transferState||!!transferRow;
   setText(noPackages,noPackagesLabel);
   nativeTripSettings.hidden=!packages.length;noPackages.hidden=!!packages.length;
   const areaOffers=coveringAreaOffers();
   if(areaPoints){
    areaUncovered=!areaOffers.length;
    areaResult=areaUncovered?say('مفيش حزمة خريطة وطرق واحدة بتغطي كامل المنطقة المحددة.','No single map and road package covers the entire selected area.'):
     say('اختيارات بتغطي المنطقة بالكامل وفق فهرس الحزم: ','Options covering the entire selected area according to package indexes: ')+areaOffers.length+' · '+say('حجم التنزيل للحزمة كاملة، والتوفر يحتاج تحقق.','Download size is for the full package; availability is checked separately.');
   }
   chooseArea.hidden=!packages.length||guiding;clearArea.hidden=!areaPoints;areaNote.hidden=!areaPoints;setText(areaNote,areaResult);
   if(!packages.length)return;
   const active=packages.find(pack=>pack.downloading);
   const transferring=!!transferRow||!!active;
   const areaChoice=areaPoints&&!transferring&&areaOffers.length?root.TablohNativeTrip.areaPackageChoices(areaOffers,regionPackage.value,regionProfile.value):null;
   const visiblePackages=areaChoice?packages.filter(pack=>areaChoice.ids.includes(pack.id)):packages;
   const current=visiblePackages.find(pack=>pack.id===(transferRow?.id||active?.id||areaChoice?.selected||regionPackage.value));
   const packageIds=visiblePackages.map(pack=>pack.id+':'+(pack.installed?1:0)).join(',');
   if(regionPackage.dataset.ids!==packageIds){
    const empty=doc.createElement('option');empty.value='';empty.textContent=say('اختار خريطة','Choose a map');
    regionPackage.replaceChildren(empty);
    for(const pack of visiblePackages){
     const option=doc.createElement('option');option.value=pack.id;option.textContent=pack.name+
      (pack.id==='cairo-suez-balanced-v1'?say(' • حزمة اختيارية (خريطة وطرق)',' • optional map and roads package'):
       pack.mapOnly===true?say(' • خريطة فقط',' • map only'):say(' • خريطة وطرق',' • map and roads'))+
      (pack.installed?say(' • محفوظة',' • installed'):'');
     regionPackage.append(option);
    }
    regionPackage.dataset.ids=packageIds;
   }
   regionPackage.value=current?.id||'';regionProfile.hidden=!current;
   if(!current){
    regionPackage.disabled=transferring;
    for(const action of [verifyMapPackage,nativeTripDownload,nativeTripPause,nativeTripDelete,viewGovernorate,closeGovernorate,tripMeter])action.hidden=true;
    for(const detail of [packageFiles,packageStorage,packageCoverageDetail])detail.hidden=true;
    nativeTripStatus.dataset.packageState='listed';setText(nativeTripStatus,say('اختار خريطة عشان تشوف حالتها وحجمها.','Choose a map to see its status and size.'));
    return;
   }
   packageFiles.hidden=false;
   const desiredProfile=transferRow?.profile||active?.downloadingProfile||regionProfile.value;
   const profileChoice=areaChoice?{options:areaChoice.options,selected:areaChoice.profile}:nativeTrip.packageProfileChoice?.(current.profiles,desiredProfile);
   if(profileChoice){
    for(const option of regionProfile.options)option.disabled=!profileChoice.options.includes(option.value);
    regionProfile.value=profileChoice.selected;
   }else regionProfile.value=desiredProfile;
   regionPackage.disabled=regionProfile.disabled=transferring;
   const selected=current.profiles[regionProfile.value];
   const availability=!transferring&&selected&&!selected.installed
    ?tripAvailability({state:'available',region:{id:current.id,nativeTrip:true,profile:regionProfile.value}},{probe:false}):null;
   nativeTripStatus.dataset.packageState=transferring?'downloading':selected?.installed?'installed':availability||'listed';
   verifyMapPackage.hidden=areaUncovered||!selected||selected.installed||transferring;
   verifyMapPackage.disabled=guiding||availability==='checking'||availability==='offline';
   nativeTripDownload.hidden=areaUncovered||!selected||selected.installed||transferring||availability!=='available';
   nativeTripDownload.disabled=transferring;
   nativeTripPause.hidden=!transferring;
   nativeTripDelete.hidden=transferring||!current.installed&&!current.installedBytes&&!current.storedPartialBytes&&!Object.values(current.profiles).some(profile=>profile.received);
   nativeTripDelete.disabled=guiding||transferring;
   tripMeter.hidden=!transferring;
   viewGovernorate.hidden=current.mapOnly!==true||selected?.mapInstalled!==true||transferring||guiding;
   closeGovernorate.hidden=!viewMapPack||guiding;
   if(!selected)return;
   const mb=bytes=>formatPackageBytes.format(bytes/1000000)+' MB';
   const remoteProgress=active?.profiles[active.downloadingProfile];
   const progressData=transferProgress||remoteProgress;
   const amount=mb(Math.max(0,selected.total-selected.received));
   const resumed=(selected.partialBytes??selected.received)>0;
   const files=[say('الخريطة','Map')+': '+((selected.mapInstalled??selected.installed)?say('محفّظة','stored'):say('غير محمّلة','not installed')),
    say('بيانات المسارات','Routing data')+': '+(current.mapOnly===true?say('غير مشمولة في الحزمة','not included in package'):(current.roadsInstalled??selected.installed)?say('محفّظة','stored'):say('غير محمّلة','not installed'))];
   if(typeof current.updated==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(current.updated))files.push(say('تحديث البيانات','Data updated')+': '+current.updated);
   setText(packageFiles,files.join(' · '));
   const sizes=[];
   if(selected.total>0)sizes.push(say('حجم التنزيل','Download size')+' '+mb(selected.total));
   if(current.installedBytes>0)sizes.push(say('محفّظ','Stored')+' '+mb(current.installedBytes));
   if(current.storedPartialBytes>0&&!transferring)sizes.push(say('تنزيل جزئي','Partial download')+' '+mb(current.storedPartialBytes));
   if(selected.requiredBytes>0&&!transferring){
    sizes.push(say('مساحة مطلوبة','Space needed')+' '+mb(selected.requiredBytes));
    if(Number.isFinite(current.usableBytes)&&current.usableBytes<selected.requiredBytes)sizes.push(say('المساحة المتاحة مش كفاية','Not enough free space'));
   }
   setText(packageStorage,sizes.join(' · '));packageStorage.hidden=!sizes.length;
   if(previousCoverageRows!==selected.coverageRows){
    previousCoverageRows=selected.coverageRows;packageCoverage=nativeTrip.coverageSummary?.(selected.coverageRows)||null;
   }
   if(packageCoverage){
    const [w,s,e,n]=packageCoverage.map(value=>value.toFixed(3));
    setText(packageCoverageDetail,say('نطاق تقريبي','Approximate extent')+
     ': '+s+', '+w+' ↔ '+n+', '+e+' · '+say('مش كل النطاق بالضرورة مغطّى','Not all of this extent is necessarily covered'));
   }
   packageCoverageDetail.hidden=!packageCoverage;
   setText(nativeTripDownload,resumed?say('استئناف الحزمة','Resume package'):say('تنزيل الحزمة','Download package'));
   const name=current.name+(current.name?' · ':'');
   const waiting=nativeTrip.info?.transferState==='waiting'?say('في انتظار الاتصال…','Waiting for a connection…')+' · ':'';
   setText(nativeTripStatus,name+(transferring?(waiting+(progressData?tripProgress(progressData):say('جارٍ تجهيز التنزيل…','Preparing download…'))):
    selected.installed?say('محفّظة على الجهاز','Stored on device')+' · '+mb(current.installedBytes||selected.total):
    (availability==='available'?amount+(resumed?say(' متبقي',' remaining'):''):
     availability==='checking'?say('جارٍ التحقق من التوفر…','Checking availability…'):
     availability==='listed'?say('مدرجة في الفهرس؛ تحقّق من التوفر الأول.','Listed in the catalog; verify availability first.'):
     isOffline()?say('اتصل بالنت للتنزيل.','Connect to download.'):
     say('غير متاحة للتنزيل حاليًا.','Currently unavailable to download.'))+(transferMessage?' · '+transferMessage:'')));
   if(transferring)showTripProgress(progressData||{});
  }

  function handleOfflineAreaPoint(point){
   if(!areaPick||!safe()||guiding||!validPoint(point))return false;
   const first=areaPick.first;
   if(!first){
    areaPick.first=point;
    setText(status,say('اضغط على الركن المقابل للمنطقة.','Tap the opposite corner.'));
    return true;
   }
   if(Math.abs(point[0]-first[0])<.001||Math.abs(point[1]-first[1])<.001||Math.abs(point[0]-first[0])>180){
    setText(status,say('اختار ركن مقابل عشان تحدد مساحة واضحة.','Choose an opposite corner to define an area.'));
    return true;
   }
   if(areaPick.district&&showDistrictArea){areaPick=null;setText(status,'');showDistrictArea([first,point]);return true}
   areaPick=null;
   // Native coverage tests all tiles inside this diagonal’s bounding rectangle, not only its corners.
   areaPoints=[first.slice(),point.slice()];
   const offers=coveringAreaOffers(),matched=offers[0];
   areaUncovered=!matched;
   if(matched){regionPackage.value=matched.region.id;regionProfile.value=matched.region.profile;}
   openSettings();regions.open=true;
   refreshNativeTripSettings();setText(status,areaResult);refreshTripOffer();return true;
  }
  function tripPlan(profile=tripCoverage.value){
   if(!route||offlineMode||!root.TablohOfflineTrip)return null;
   const points=route.geometry.coordinates;
   const legacy=root.TablohOfflineTrip.plan(points,[],packs,profile);
   const native=nativeTrip?.plan(points,root.TablohOfflineTrip.margins[profile]);
   return native||legacy;
  }
  const tripPublished=new Map();
  function tripAvailability(plan,{probe=true,force=false}={}){
   if(!plan?.region?.nativeTrip||plan.state!=='available'||typeof nativeTrip?.checkAvailability!=='function')return 'unavailable';
   if(isOffline())return 'offline';
   const key=plan.region.id+':'+plan.region.profile,known=tripPublished.get(key);
   if(known&&(!force||known.state==='checking')&&Date.now()-known.at<120000)return known.state;
   if(!probe)return 'listed';
   if(tripPublished.size>=16)tripPublished.delete(tripPublished.keys().next().value);
   const pending={at:Date.now(),state:'checking'};
   tripPublished.set(key,pending);
   void nativeTrip.checkAvailability(plan.region).then(ok=>{
    if(tripPublished.get(key)!==pending)return;
    pending.state=ok===true?'available':'unavailable';pending.at=Date.now();
    refreshTripOffer();refreshNativeTripSettings();if(ok===true)maybeDownloadTrip();
   }).catch(()=>{
    if(tripPublished.get(key)!==pending)return;
    pending.state='unavailable';pending.at=Date.now();refreshTripOffer();refreshNativeTripSettings();
   });
   return pending.state;
  }
  const formatPackageBytes=new Intl.NumberFormat(en?'en':'ar-EG',{maximumFractionDigits:2});
  function refreshContinueOnline(){
   refreshSavedActions();
   tripStart.hidden=tripOffer.hidden||tripOffer.dataset.state!=='available'||guiding||!!startPoint||isOffline()||!isFresh();
   tripStart.disabled=!isFresh()||requesting;
  }
  function refreshTripOffer(){
   offlineLauncher.hidden=!tripDownloadAllowed();
   if(offlineDialog.open&&(!tripDownloadAllowed()||offlineDraft?.revision!==routeRevision))offlineDialog.close();
   const plan=tripPlan();
   const native=plan?.region?.nativeTrip?plan:null;
   const graphReady=!!route?.tablohGraphId&&nativeTrip?.graphPackages?.some(p=>p.id===route.tablohGraphId&&p.installed===true);
   tripCoverageReady=plan?.state==='installed'||graphReady===true;
   if(viewMapPack){
    const selected=nativeTrip?.packageInfo(viewMapPack.id)?.profiles?.[viewMapPack.profile];
    if(!selected?.mapInstalled){viewMapPack=null;resizeMap()}
   }
   const previousMap=displayedTripPack;
   displayedTripPack=native?.state==='installed'?native.region:null;
   syncGovernorate(freshMapFix());
   if(nativeMap&&(previousMap?.id!==displayedTripPack?.id||previousMap?.profile!==displayedTripPack?.profile))resizeMap();

   const availability=route&&!guiding?tripAvailability(native):'unavailable';
   const transferring=!!transferRow||!!nativeTrip?.packages?.some(pack=>pack.downloading);
   const canDownload=availability==='available';
   tripOffer.dataset.state=availability;
   tripOffer.hidden=!route||!!areaPick||guiding||offlineMode||savedRouteOnly||!safe()||transferring||dismissedOffer===routeRevision||
     tripCoverageReady||availability==='checking'||(!!nativeTrip&&!canDownload);
   tripDownload.hidden=!canDownload;tripDownload.disabled=transferring||!canDownload;
   refreshContinueOnline();
   if(tripOffer.hidden)return;
   setText(tripTitle,canDownload?say('حزمة أوفلاين متاحة','Offline package available'):
     availability==='offline'?say('اتصل بالنت للتحقق من الحزمة','Connect to check for a package'):
       say('مفيش حزمة أوفلاين للرحلة دي','No offline package for this trip'));
   setText(tripInfo,canDownload?formatPackageBytes.format(native.bytes/1000000)+' MB'+(native.received?say(' متبقي',' remaining'):''):'');
   if(canDownload)setText(tripDownload,native.received?say('استئناف التنزيل','Resume download'):say('تنزيل حزمة الرحلة','Download trip package'));

  }
  let nativeDownloadActive=false;
  async function downloadRegion(row,announce=()=>{},autoWifi=false){
   if(downloadController||nativeTrip?.info?.transferState||nativeTrip?.packages?.some(pack=>pack.downloading))return false;
   nativeDownloadActive=row.nativeTrip===true;
   const controller=new AbortController();
   downloadController=controller;transferRow=row;transferProgress=null;transferMessage='';
   refreshTripOffer();refreshNativeTripSettings();
   try{
    const ok=await nativeTrip.download(controller.signal,progress=>{
     transferProgress=progress;announce(tripProgress(progress));refreshNativeTripSettings();
    },row.profile,autoWifi,row.id);
    if(ok)resizeMap();
    return ok;
   }catch(error){
    const paused=controller.signal.aborted||error.name==='AbortError'||error.message==='trip-download-paused';
    const wifi=error.message==='trip-wifi-unavailable';
    transferMessage=paused?say('التنزيل متوقف مؤقتًا.','Download paused.'):
     wifi?say('اتصل بشبكة Wi-Fi للاستئناف.','Connect to Wi-Fi to resume.'):
     error.message==='insufficient-trip-storage'?say('المساحة مش كفاية.','Not enough storage.'):
     error.message==='trip-download-in-progress'?say('فيه تنزيل شغّال بالفعل.','A download is already in progress.'):

     say('التنزيل ما اكتملش. حاول تاني.','Download incomplete. Try again.');
    announce(transferMessage);return false;
   }finally{
    downloadController=null;nativeDownloadActive=false;transferRow=null;transferProgress=null;
    refreshTripOffer();refreshNativeTripSettings();
   }
  }
  function tripProgress({received,total}){
   const amount=bytes=>formatPackageBytes.format(bytes/1000000)+' MB';
   if(!Number.isFinite(total)||total<=0)return amount(received);
   return amount(received)+' / '+amount(total)+' · '+format.format(Math.min(100,Math.floor(received/total*100)))+'%';
  }
  function showTripProgress(data){
   if(!Number.isFinite(data.total)||data.total<=0){tripMeter.removeAttribute?.('value');return}
   tripMeter.value=Math.max(0,Math.min(100,data.received/data.total*100));
  }
  async function downloadTrip(){
   const plan=tripPlan();
   if(tripOffer.hidden||!safe()||downloadController||plan?.state!=='available'||tripAvailability(plan)!=='available')return;
   dismissedOffer=routeRevision;
   await downloadRegion(plan.region);
  }
  function pauseAutoTrip(){if(autoTransfer&&!keepNativeDownload)downloadController?.abort()}
  let keepNativeDownload=false;
  function maybeDownloadTrip(){
   if(!autoDownload||!guiding||!route||offlineMode||savedRouteOnly||isOffline()||downloadController||doc.hidden)return;
   const margin=root.TablohOfflineTrip?.margins?.[tripCoverage.value];
   const plan=nativeTrip?.plan(route.geometry.coordinates,margin);
   if(plan?.state!=='available'||tripAvailability(plan)!=='available')return;
   const key=plan.region.id+':'+plan.region.profile;
   if(key===autoTried)return;
   autoTried=key;autoTransfer=true;
   void (async()=>{
    const ok=await downloadRegion(plan.region,()=>{},true);
    autoTransfer=false;
    if(guiding&&ok)updateProgress(false);
    if(guiding&&ok&&isOffline()&&offlineRerouteBlocked){offlineRerouteBlocked=false;lastReroute=-Infinity;updateProgress(false);}
   })();
  }
  root.addEventListener('pagehide',()=>{if(!nativeDownloadActive)downloadController?.abort()});

  function syncDownloadedMap(){
   if(!map||offlineMode||!root.TablohOfflineTrip)return;
   const next=(savedRouteOnly||root.navigator?.onLine===false)&&route?
    [...packs.values()].find(pack=>root.TablohOfflineTrip.covers(pack.bounds,route.geometry.coordinates,'economy')):null;
   if(next===autoRegion||(!next&&!autoRegion))return;
   autoRegion=next||null;
   if(autoRegion)showDownloadedRoads(autoRegion);
   else{hideDownloadedRoads();attachTiles()}
  }
  root.addEventListener('online',()=>{
   syncDownloadedMap();resizeMap();autoTried='';tripPublished.clear();refreshTripOffer();refreshNativeTripSettings();
   if(guiding){offlineRerouteBlocked=false;lastReroute=-Infinity;updateProgress(false);maybeDownloadTrip()}
  });
  root.addEventListener('offline',()=>{
   syncDownloadedMap();resizeMap();pauseAutoTrip();refreshTripOffer();refreshNativeTripSettings();if(guiding)updateProgress(false);
  });
  let compass=null,routeRenderer=null,tileWatch=null;
  const tileNotice=doc.createElement('p');tileNotice.className='tabloh-map-tile-status';tileNotice.setAttribute('role','status');tileNotice.hidden=true;
  mapBox.append(tileNotice);
  function tileStatus(phase){
   const messages={
    offline:say('الخريطة: الاتصال مقطوع.','Map: connection is offline.'),
    partial:say('بعض أجزاء الخريطة لم تتحمّل.','Some map tiles did not load.'),
    failed:say('تعذر تحميل الخريطة. راجع الإنترنت.','Map tiles failed to load. Check the connection.')
   };
   setText(tileNotice,messages[phase]||'');tileNotice.hidden=!messages[phase];
  }
  const turnMarker=createTurnMarker(L);
  const headingUI=doc.body.dataset.runtime==='drive'?root.TablohMapHeading:null;
  function initMap(view){
   if(map)return;
   nativeSelected=supportsNativeRenderer&&preferredRenderer==='maplibre';
   if(nativeSelected){
    map=nativeMap=showNativeMap(view);
    panel.classList.add('tabloh-native-navigation');
    syncMapVisibility();
    return;
   }
   map=L.map(mapBox,{...headingUI?.options,trackResize:false,minZoom:2,maxZoom:21}).setView(view?.center||[30.0444,31.2357],view?.zoom||11);
   routeRenderer=L.canvas?.({padding:.25})||null;
   let compassHost=mapBox;
   if(L.control){
    // Keep zoom, recenter and compass in Leaflet's top-left flow. A compass
    // pinned to a fixed top offset collides with recenter as the dock moves.
    const locationControl=L.control({position:'topleft'});
    locationControl.onAdd=()=>{
     const box=doc.createElement('div');box.className='tabloh-map-location-control tabloh-map-control-stack';
     L.DomEvent.disableClickPropagation(box);L.DomEvent.disableScrollPropagation(box);
     box.append(follow);compassHost=box;return box;
    };
    locationControl.addTo(map);
   }
   compass=headingUI?.mount(map,compassHost,say,safe)||null;
   compass?.setSuspended(!mapIsVisible());
   tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:21,maxNativeZoom:19,keepBuffer:3,updateWhenIdle:false,updateInterval:180,updateWhenZooming:false,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · OSRM · Photon'});
   tileWatch=root.TablohMapTiles?.watch(tiles,tileStatus);
   const mapEvents=new AbortController();
   leafletMapEvents=mapEvents;
   const options={signal:mapEvents.signal};
   let held=null,timer=null,ignoreTapUntil=0;
   const clearHold=()=>{clearTimeout(timer);timer=null;held=null};
   options.signal.addEventListener('abort',clearHold,{once:true});
   mapBox.addEventListener('pointerdown',e=>{
    if(!safe()||guiding||routeChoicesOpen||!e.isPrimary||e.button!==0||e.target.closest('.leaflet-control'))return;
    clearHold();const point={x:e.clientX,y:e.clientY,id:e.pointerId,event:e};held=point;
    timer=setTimeout(()=>{
     if(held!==point||!safe()||guiding||!panel.open)return;
     const fix=map.mouseEventToLatLng(point.event);
     ignoreTapUntil=Date.now()+650;if(!handleOfflineAreaPoint([fix.lng,fix.lat]))selectPlanPoint([fix.lng,fix.lat]);clearHold();
    },550);
   },options);
   mapBox.addEventListener('pointermove',e=>{if(held?.id===e.pointerId&&crossedHoldRadius(e.clientX,e.clientY,held.x,held.y))clearHold()},options);
   for(const name of ['pointerup','pointercancel','pointerleave'])mapBox.addEventListener(name,clearHold,options);
   mapBox.addEventListener('contextmenu',e=>{if(guiding||!safe()||held||Date.now()<ignoreTapUntil)e.preventDefault()},options);
   map.on('click',event=>{
    if(Date.now()<ignoreTapUntil||!safe())return;
    if(routeChoicesOpen){
     if(!map.latLngToContainerPoint)return;
     const at=event.containerPoint||map.latLngToContainerPoint(event.latlng);
     const distance=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((at.x-a.x)*dx+(at.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(a.x+t*dx-at.x,a.y+t*dy-at.y)};
     let match=-1,min=13;
     const scores=routeChoices.map(candidate=>{
      let nearest=Infinity,previous=null;
      for(const [x,y] of simplifyRouteLine(candidate.geometry.coordinates)){
       const next=map.latLngToContainerPoint([y,x]);if(previous)nearest=Math.min(nearest,distance(previous,next));previous=next;
      }return nearest;
     });
     for(let i=0;i<scores.length;i++){if(routeChoices[i]!==route&&scores[i]<min){match=i;min=scores[i];}}
     if(match>=0&&min+2<(scores[routeChoices.indexOf(route)]??Infinity))chooseRoute(match);
     return;
    }
    if(!guiding&&!handleOfflineAreaPoint([event.latlng.lng,event.latlng.lat]))selectPlanPoint([event.latlng.lng,event.latlng.lat]);
   });
   mapBox.addEventListener('pointerdown',e=>{
    if(e.target.closest('.leaflet-control'))return;
    mapPointers.add(e.pointerId);cancelMapFollow();
   },options);
   const finishMapPointer=e=>{if(mapPointers.delete(e.pointerId)&&!mapPointers.size)scheduleMapFollow(true)};
   root.addEventListener('pointerup',finishMapPointer,options);
   root.addEventListener('pointercancel',finishMapPointer,options);
   map.on('dragstart rotatestart',()=>{clearHold();exploreMap();refreshMapOverlays()});
   map.on('dragend rotateend zoomend',()=>{if(!following)scheduleMapFollow(true)});
   map.on('moveend zoomend',refreshMapOverlays);
   map.on('rotate',()=>{if(!guiding||!following)paintVehicle(positionMarker,map,latestHeading);refreshMapOverlays()});
   map.on('zoomstart',()=>{if(!autoZoom&&!autoZoomPending)manualZoom=true});
   map.on('zoomend',()=>{if(!autoZoomPending&&!autoZoom)rememberZoom(map.getZoom());autoZoomPending=false});
   syncMapVisibility();
  }
  function switchRenderer(){
   const center=map.getCenter(),zoom=map.getZoom(),cachedRoute=route;
   cancelResize();cancelMapFollow(true);cancelMotion();turnMarker.clear();hideDownloadedRoads();
   leafletMapEvents?.abort();leafletMapEvents=null;
   tileWatch?.dispose();tileWatch=null;compass?.destroy();compass=null;
   if(nativeMap)nativeMap.dispose();else{
    map.remove();
    for(const name of [...mapBox.classList])if(name.startsWith('leaflet-'))mapBox.classList.remove(name);
   }
   map=nativeMap=tiles=routeRenderer=offlineRenderer=undefined;
   marker=positionMarker=startMarker=routeLayer=remainingLayer=routeTipLayer=null;routeChoiceLayers=[];
   fullMapVisible=false;panel.classList.remove('tabloh-native-navigation');mapBox.classList.remove('tabloh-map-stale');
   initMap({center:[center.lat,center.lng],zoom});
   root.TablohCockpitV4?.setDriveLive(liveCard&&!nativeSelected&&!savedRouteOnly);
   if(offlineMode&&region)showDownloadedRoads(region);else if(autoRegion)showDownloadedRoads(autoRegion);
   paintSelectedDestination();paintStartPoint();
   if(cachedRoute){paintRouteLayers(cachedRoute);refreshRouteChoices();}
   if(!cachedRoute){setText(status,'');clearRetry();}
   lastRoute=-Infinity;
   syncMapVisibility();resizeMap();
  }
  function paintSelectedDestination(){
   if(nativeMap){nativeMap.destination();return;}
   const point=destination;
   marker?.remove();marker=null;
   if(point)marker=L.circleMarker([point[1],point[0]],{renderer:routeRenderer,radius:8,color:'#ff515d',fillOpacity:.8}).addTo(map);
  }
  function select(point,label){if(!core.valid(point))return;plannedVia=[];remainingVia=[];destinationDraft='';destination=point;invalidateRoute();renderPlaces();
   paintSelectedDestination();
   const input=doc.getElementById('navDestination');input.value=label||point[1].toFixed(6)+','+point[0].toFixed(6);selectedText=input.value;input.dispatchEvent(new Event('input'));
   searchGeneration++;searchRequest?.abort();searchRequest=null;search.disabled=false;results.replaceChildren();
   pendingOnline=null;onlinePrompt.hidden=true;
   favoriteAdd.disabled=false;favoriteEdit.hidden=true;calculate.disabled=false;picker.setAttribute('data-has-destination','');
   const message=say('تم اختيار الوجهة. اضغط «معاينة المسار».','Destination selected. Choose Preview route.');
   setSearchStatus(message);status.textContent=message;syncPlan();
  }
  doc.getElementById('navDestination').addEventListener('input',()=>{if(searchTarget==='start'){searchGeneration++;searchRequest?.abort();searchRequest=null;search.disabled=false;results.replaceChildren();setSearchStatus('');return}const value=doc.getElementById('navDestination').value;if(value===selectedText)return;picker.removeAttribute('data-has-destination');destination=null;selectedText='';plannedVia=[];remainingVia=[];invalidateRoute();nativeMap?.destination();marker?.remove();calculate.disabled=true;favoriteAdd.disabled=true;favoriteEdit.hidden=true;renderPlaces();results.replaceChildren();searchGeneration++;searchRequest?.abort();searchRequest=null;search.disabled=false;setSearchStatus('');status.textContent=''});
  async function fetchJSON(url,controller=new AbortController(),deadline=10000){const timer=setTimeout(()=>controller.abort(),deadline);try{const response=await fetch(url,{signal:controller.signal,credentials:'omit'});if(!response.ok)throw Error('service-http-'+response.status);return await response.json()}finally{clearTimeout(timer)}}
  let suggestionTimer;
  function showDistrictResults(query){
   if(!districtSearch||!safe()||query.length<2||query.length>160)return false;
   const rows=districtSearch.suggest(query,freshMapFix()?.point,core.meters);
   if(!rows.length)return false;
   results.replaceChildren();
   for(const row of rows){
    const label=[row.number,row.name].filter(Boolean).join(' ');
    const entry=button(label,()=>{
     if(!safe()||input.value.trim()!==query)return;
     const [lon,lat]=row.location;
     if(!enabled&&root.navigator?.onLine===false){
      setSearchStatus(label+' · '+lat.toFixed(6)+', '+lon.toFixed(6)+' · '+say('اختر حزمة طرق للعرض','Select a road pack for display'));return;
     }
     requestOnline('map',()=>{
      if(!safe()||input.value.trim()!==query||!enable())return;
      selectPlanPoint(row.location,label);map.setView([lat,lon],16);results.replaceChildren();
     });
    },results);
    const caption=doc.createElement('small');
    caption.textContent=(en?row.en:row.area)+(Number.isFinite(row.distance)?' · '+fmtDistance(row.distance):'');
    entry.append(caption);
   }
   setSearchStatus(say('نتائج محلية • تغطية جزئية','Local results • partial coverage')+' · © OpenStreetMap contributors');
   return true;
  }
  input.addEventListener('input',()=>{
   clearTimeout(suggestionTimer);
   const query=input.value.trim(),mark=searchGeneration;
   if(query.length<2||query===selectedText||parseCoordinateQuery(query)!==undefined)return;
   suggestionTimer=setTimeout(()=>{
    if(mark===searchGeneration&&input.value.trim()===query&&!searchRequest)showDistrictResults(query);
   },140);
  });
  let searchGeneration=0,searchRequest=null;const cache=new Map();
  function coordinateOutOfRange(){
   results.replaceChildren();
   setSearchStatus(say('الإحداثيات خارج النطاق. اكتب خط العرض أولًا ثم خط الطول.','Coordinates are out of range. Enter latitude first, then longitude.'));
  }
  async function find(){
   const measureSearchAt=measureNow();
   const point=parseCoordinateQuery(input.value);
   if(point===null){coordinateOutOfRange();return}
   if(point){selectPlanPoint(point,'');map.setView([point[1],point[0]],15);results.replaceChildren();return}
   if(offlineMode||savedRouteOnly||(root.navigator?.onLine===false&&nativeTrip?.searchPlaces)){
    results.replaceChildren();const term=input.value.trim();
    if(!term)return;
    const searchMark=++searchGeneration;
    if(nativeTrip?.searchPlaces){
     try{
      const found=await nativeTrip.searchPlaces(term,freshMapFix()?.point);
      if(searchMark!==searchGeneration||input.value.trim()!==term)return;
      if(found.results.length){
       results.replaceChildren();
       for(const place of found.results){
        const label=place.name+(place.nameEn?' · '+place.nameEn:'');
        const b=button(label,()=>{
         if(!safe()||input.value.trim()!==term)return;
         if(!enabled||!map){setSearchStatus(label+' · '+place.location[1].toFixed(6)+', '+place.location[0].toFixed(6));return;}
         selectPlanPoint(place.location,place.name);map.setView([place.location[1],place.location[0]],16);results.replaceChildren();
        },results);
        const caption=doc.createElement('small');caption.textContent=[place.address,place.governorate,place.matchQuality==='nearby'&&typeof place.landmark==='string'&&Number.isFinite(place.landmarkDistance)?say('قريب من ','Near ')+place.landmark+' · '+fmtDistance(place.landmarkDistance)+' '+say('(مسافة مباشرة، راجع العنوان)','(straight-line distance; verify address)'):place.matchQuality==='partial'?say('تطابق جزئي؛ راجع العنوان','Partial match; verify address'):place.matchQuality==='variant'?say('كتابة بديلة','Alternate spelling'):'',Number.isFinite(place.distance)?fmtDistance(place.distance):''].filter(Boolean).join(' · ');b.append(caption);
       }
       setSearchStatus(say('بحث في المحافظات المحمّلة • تغطية حسب المصدر','Search in downloaded governorates • source-dependent coverage')+' · © OpenStreetMap contributors');return;
      }
     }catch{}
    }
    if(searchMark!==searchGeneration||input.value.trim()!==term)return;
    const local=showDistrictResults(term);
    const matches=localRoadResults(region?.places||[],term,freshMapFix()?.point,core.meters);
    for(const place of matches){const b=doc.createElement('button');b.type='button';b.textContent=place.name+(place.nameEn?' · '+place.nameEn:'')+(Number.isFinite(place.distance)?' · '+fmtDistance(place.distance):'');b.onclick=()=>{selectPlanPoint(place.location,place.name);map.setView([place.location[1],place.location[0]],16);results.replaceChildren()};results.append(b)}
    if(local)return;
    setSearchStatus(matches.length?say('بحث محلي في أسماء الطرق المحمّلة؛ لا يشمل كل العناوين أو الأماكن.','Local search of loaded road names; not all addresses or places.'):say('لا يوجد اسم طريق مطابق في المنطقة؛ اختر من الخريطة.','No matching road name in this region; select on map.'));return}
   if(!enabled||searchRequest)return;
   const q=input.value.trim();if(!q||q.length>160)return;
   const searchMark=++searchGeneration,controller=new AbortController();searchRequest=controller;search.disabled=true;results.replaceChildren();
   const nearby=freshMapFix()?.point;
   setSearchStatus(say('جارٍ البحث…','Searching…'));
   if(root.navigator?.onLine===false){
    setSearchStatus(say('الإنترنت غير متصل. تقدر تختار من الخريطة.','No internet connection. You can choose on the map.'),true);
    searchRequest=null;search.disabled=false;return;
   }
   try{
    const current=()=>searchMark===searchGeneration&&input.value.trim()===q&&!offlineMode&&!controller.signal.aborted;
    async function loadResults(term,deadline){
     const url=photonSearchUrl(term),cached=cache.get(url);
     if(cached&&Date.now()-cached.at<PHOTON_CACHE_MS)return cached.data;
     const data=await fetchPhotonSearch(root,term,controller.signal,deadline);
     if(!Array.isArray(data?.features)||data.features.some(f=>f===null||typeof f!=='object'))throw Error('search-response-invalid');
     if(!controller.signal.aborted){
      cache.delete(url);
      if(cache.size>=30)cache.delete(cache.keys().next().value);
      cache.set(url,{at:Date.now(),data});
     }
     return data;
    }
    const started=Date.now(),variants=photonQueryVariants(q);
    let rows=photonResults(await loadResults(variants[0],8000),q,nearby,core.meters);
    const correction=safeSearchCorrection(q);
    let confirmedCorrection=false;
    // A bounded alternative helps Arabic spelling without replacing useful original matches.
    if(!rows.some(row=>row.fullMatch)&&variants.length>1&&current()){
     for(const variant of variants.slice(1,3+(rows.length===0?1:0))){
      const left=8000-(Date.now()-started);if(left<500||!current())break;
      try{
       const next=photonResults(await loadResults(variant,Math.min(left,2500)),q,nearby,core.meters);
       if(correction&&variant===correction&&next.some(row=>row.correctionTitle===searchWords(correction).join(' ')))confirmedCorrection=true;
       const combined=new Map(rows.map(row=>[row.key,row]));
       for(const row of next)if(!combined.has(row.key)||combined.get(row.key).score<row.score)combined.set(row.key,row);
       rows=compareSearchRows([...combined.values()]);
       if(rows.some(row=>row.fullMatch))break;
      }catch(error){if(!rows.length)throw error;break}
     }
    }
    if(!current())return;
    for(const {point,label,distance,kind} of rows){
     const b=doc.createElement('button');b.type='button';b.textContent=label+(Number.isFinite(distance)?' · '+fmtDistance(distance):'');
     if(kind){
      const type=doc.createElement('small');type.className='tabloh-search-kind';type.textContent=kind==='admin'?say('منطقة إدارية','Administrative area'):say('تجمّع سكني','Locality');
      b.append(type);
     }
     b.onclick=()=>{selectPlanPoint(point,label);map.setView([point[1],point[0]],14);results.replaceChildren()};results.append(b);
    }
    if(!results.childElementCount)setSearchStatus(say('مفيش نتائج مطابقة. غيّر الاسم أو اختار من الخريطة.','No matching results. Change the name or choose on the map.'),false,true);
    else{setSearchStatus(confirmedCorrection&&!rows.some(row=>row.fullMatch)?say('تقصد «'+correction+'»؟ اختار النتيجة المناسبة.','Did you mean “'+correction+'”? Choose the right result.'):say('اختار نتيجة لمعاينة المسار.','Choose a result to preview the route.'));clearRetry()}
   }catch(error){if(searchMark===searchGeneration&&input.value.trim()===q&&!doc.hidden){
    const timeout=error?.name==='TimeoutError';
    navMetrics.lastError=timeout?'search-timeout':'search-unavailable';
    setSearchStatus(timeout?say('البحث اتأخر ومردّش.','Search timed out.'):say('البحث غير متاح حاليًا.','Search unavailable.'),true,true);
   }}finally{if(searchRequest===controller){navMetrics.searchMs=measureNow()-measureSearchAt;searchRequest=null;search.disabled=false}}
  }
  let summaryPoints=[],summarySignature='',routeRevision=0,remainingLayer=null,routeTipLayer=null,paintedTailSegment=-1,routeIndex=0,pendingRouteIndex=0,lastPaintAt=0,paintedRouteIndex=0;
  const laneStrip=doc.createElement('div');laneStrip.className='tabloh-lanes';laneStrip.dir='ltr';laneStrip.hidden=true;guidance.append(laneStrip);
  let previousLanes='';
  function emitSummary(phase,turn,turnPoint=null,lanes=[]){
   const identity=lanes.map(l=>l.arrow+Number(l.valid)).join('');
   if(previousLanes!==identity){
    previousLanes=identity;laneStrip.replaceChildren();laneStrip.hidden=!lanes.length;
    for(const lane of lanes){
     const cell=doc.createElement('span');cell.textContent=lane.arrow;
     cell.dataset.allowed=String(lane.valid);laneStrip.append(cell);
    }
   }
   const nextTurn=phase==='guidance'&&turn&&validPoint(turnPoint)?{point:turnPoint,direction:turn.direction}:null;
   visibleTurn=nextTurn;
   if(mapIsVisible()&&!nativeMap)refreshMapOverlays();
   compass?.setGuidance(guiding&&!['idle','preview','arrived'].includes(phase));
   setText(turnIcon,nextTurn&&Object.hasOwn(turnGlyphs,nextTurn.direction)?turnGlyphs[nextTurn.direction]:'');
   const summary={phase,lanes,routeRevision,provider:route?.provider==='geoapify'?'geoapify':null,source:route?.source||(route?(offlineMode?'downloaded':'online'):null),destination:route?selectedText.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,160):'',instruction:cue.textContent,turnDirection:turn?.direction??null,turnLabel:turn&&!en?turn.label:null,distanceLabel:distanceLabel.textContent,tripLabel:progress.textContent,turnKey:nextTurn?routeRevision+':'+stepIndex:null,points:route?summaryPoints:[],nextTurn,routeIndex:routeIndex};
   const {points,...state}=summary;const signature=JSON.stringify([routeRevision,state]);
   if(signature!==summarySignature){summarySignature=signature;root.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:summary}));if(nativeMap&&liveCard&&!panel.open)resizeMap();}
  }
  const format=new Intl.NumberFormat(en?'en':'ar-EG',{maximumFractionDigits:1});
  const arrivalClock=new Intl.DateTimeFormat(en?'en':'ar-EG',{hour:'2-digit',minute:'2-digit'});
  const fmtDistance=m=>format.format(m>=1000?m/1000:Math.ceil(m/5)*5)+' '+(m>=1000?say('كم','km'):say('م','m'));
  const fmtMinutes=m=>format.format(Math.max(0,Math.ceil(m/60)))+' '+say('دقيقة','min');
  function setText(element,value){if(element.textContent!==value)element.textContent=value}
  function cancelVoice(){voiceRequestEpoch++;nativeVoice?.stop?.().catch(()=>{});if(webVoice)webVoice.cancel();else root.speechSynthesis?.cancel()}
  function resetJourney(){routeIndex=0;pendingRouteIndex=0;lastPaintAt=0;matched=null;syncRoutePaint(true);matchedFix=null;stepIndex=1;spoken.clear();offRoute=0}
  function showPreview(){
   start.hidden=!route;stopButton.hidden=true;guidance.hidden=!route;guidance.dataset.mode='preview';distanceLabel.textContent=route?fmtDistance(route.distance):'';
   setText(cue,route?((route.tablohCosting==='motorcycle'?say('موتوسيكل • ','Motorcycle • '):'')+(route.tablohVia?.length?say('المحطات: ','Stops: ')+(route.tablohVia.length+1)+' • ':'')+say('معاينة المسار • الإرشاد لم يبدأ','Route preview • guidance not started')):'');
   progress.textContent=route?fmtMinutes(route.duration)+' · '+say('الوصول','ETA')+' '+arrivalClock.format(Date.now()+route.duration*1000):'';refreshTripOffer();start.disabled=!!startPoint||!route||!isFresh()||requesting;emitSummary(route?'preview':'idle');
  }
  function stopGuidance(){dismissVoice();cancelMapFollow(true);setRouteChoicesOpen(false);pauseAutoTrip();offlineRerouteBlocked=false;stage.classList?.remove('tabloh-guiding');calculate.hidden=false;guiding=false;refreshSavedActions();following=false;nativeMap?.preview();compass?.setExploring(false);refreshFollow();resetJourney();cancelVoice();showPreview()}
  function invalidateRoute(){clearTripSession();clearRetry();cancelLocationWait();previewFitPending=false;generation++;routeRequest?.abort();routeRequest=null;requesting=false;route=null;refreshSavedActions();routeRevision++;summaryPoints=[];nativeMap?.route([]);routeLayer?.remove();routeLayer=null;remainingLayer?.remove();remainingLayer=null;routeTipLayer?.remove();routeTipLayer=null;paintedTailSegment=-1;setRouteChoices([]);syncDownloadedMap();stopGuidance()}
  function isFresh(){return position&&Date.now()-positionAt<=FIX_AGE_MS}
  function freshMapFix(){return mapFix&&Date.now()-mapFix.timestamp<=FIX_AGE_MS?mapFix:null}
  function cancelLocationWait(){
   clearTimeout(locationDeadline);locationDeadline=null;
   pausedForPermission=false;previewAfterFix=false;recenterPending=false;pendingNear=null;
  }
  function locationUnavailable(message){
   const action=previewAfterFix?previewRoute:recenterPending?locate:null;
   if(pendingNear)nearStatus.textContent=message;
   cancelLocationWait();
   status.textContent=message;
   if(action)showRetry(action);
  }
  function requestLocation(prompt=true){
   if(!isFresh()&&gpsMeasureStart===null)gpsMeasureStart=measureNow();
   clearTimeout(locationDeadline);
   locationDeadline=setTimeout(()=>{
    if(!sharedLocation)void releaseNavigationWatch();
    locationUnavailable(say('مفيش قراءة موقع حديثة. راجع الإذن والإشارة وحاول تاني.','No recent location fix. Check permissions and signal, then try again.'));
   },LOCATION_WAIT_MS);
   return ensureLocation(prompt);
  }
  async function findLocalRoute(origin,target,alternatives=false,signal){
   try{const local=await nativeTrip?.route(origin,target,alternatives,core);if(local?.length)return local}catch{}

   signal?.throwIfAborted();
   await regionsReady;
   signal?.throwIfAborted();
   const covers=(bounds,point)=>Array.isArray(bounds)&&point[0]>=bounds[0]&&point[0]<=bounds[2]&&point[1]>=bounds[1]&&point[1]<=bounds[3];
   for(const candidate of packs.values()){
    if(!covers(candidate.bounds,origin)||!covers(candidate.bounds,target))continue;
    try{return {...root.TablohOfflineRouting.route(candidate,origin,target),source:'downloaded',area:candidate.name}}catch{}
   }return null;
  }
  const routerOptions={core,local:findLocalRoute,timeout:6500,singleProviderTimeout:10500,localTimeout:nativeTrip?15000:2500};
  const routeForMap=root.TablohRoutingService.createMapRouter({
   ...routerOptions,preferLocal:true,legacyOsrmBase:'https://router.project-osrm.org',
   readProviders:supportsNativeRenderer?()=>
    (root.TablohDriveNative?.plugin('TablohNavigation')||capMapPreview.registerPlugin('TablohNavigation')).routingProviders():null
  });
  async function calculateRoute(recalculate=false){
   if(doc.getElementById('navDestination').value!==selectedText){status.textContent=say('ابحث عن الوجهة الجديدة أو اخترها من الخريطة أولًا.','Search or select the new destination on the map first.');return}
   const initial=!recalculate&&startPoint?{point:startPoint,accuracy:0}:isFresh()?{point:position,accuracy:positionAccuracy}:recalculate?null:freshMapFix();
   if(!enabled||!initial||!destination){status.textContent=say('يلزم موقع فعلي ووجهة مختارة','An actual location and destination are required');return}
   if(requesting)return;
   if(!offlineMode&&!recalculate&&Date.now()-lastRoute<5000){status.textContent=say('استنى ثواني قبل إعادة المحاولة.','Wait a few seconds before trying again.');showRetry(previewRoute);return}
   clearRetry();
   if(!recalculate){clearTripSession();stopGuidance();start.disabled=true;setRouteChoices([])}
   if(recalculate)lastReroute=Date.now();
   const mark=++generation,origin=[...initial.point],target=[...destination],controller=new AbortController();
   const nativePlan=nativePlanActive(),costing=routingCosting,via=(recalculate?remainingVia:plannedVia).map(point=>point.slice());
   const routeMeasureAt=measureNow();
   if(!offlineMode)lastRoute=Date.now();routeRequest=controller;requesting=true;calculate.disabled=true;
   if(!recalculate)setText(status,say('بنحسب الطريق…','Calculating route…'));
   try{
    let routes;
    if(nativePlan){
     if(!nativeTrip||offlineMode)throw Error('native-plan-unavailable');
     const localRouter=root.TablohRoutingService.createRouter({core,localTimeout:15000,
      local:(from,to,alternatives)=>nativeTrip.route(from,to,alternatives,core,{via,costing})});
     const local=await localRouter({from:origin,to:target,alternatives:!recalculate&&!via.length},{signal:controller.signal,online:false});
     routes=local.map(candidate=>core.route({...candidate,tablohNativePlan:true,tablohCosting:costing,tablohVia:via}));
    }else if(offlineMode){if(!region)throw Error('offline-region-required');routes=[root.TablohOfflineRouting.route(region,origin,target)]}
    else routes=await routeForMap({from:origin,to:target,alternatives:!recalculate},
     {signal:controller.signal,online:!savedRouteOnly&&root.navigator?.onLine!==false,native:!!nativeMap});
    if(mark!==generation)return;
    if(recalculate&&(!guiding||!isFresh()))return;
    const realRoutes=distinctRoutes(routes);
    if(!realRoutes.length)throw Error('no-route');
    const approximate=initial.accuracy>50||initial.approximatePermission===true;
    setRouteChoices(recalculate?[]:realRoutes,approximate);
    useRoute(realRoutes[0],!recalculate,approximate);
    if(!recalculate&&routeChoices.length>1){setRouteChoicesOpen(true);fitPreview()}
   }catch(error){
    if(mark!==generation)return;
    navMetrics.lastError=error.name==='AbortError'?'route-timeout':isOffline()?'route-offline':'route-unavailable';
    const reason=nativePlan?say('يلزم حزمة طرق محلية تغطي كل المحطات ونوع المركبة. لم يتم تبديل نوع المسار.','Downloaded routing must cover every stop and vehicle type. No other route was substituted.'):error.message==='offline-connectivity'
     ?say('الاتصال مقطوع ولا يوجد مسار محلي مناسب.','Connection is offline and no local route is available.')
     :error.message==='routing-not-configured'
      ?say('حساب الطريق أونلاين لسه مش مفعّل في النسخة دي. تقدر تستخدم حزمة طرق تغطي الرحلة.','Online routing isn’t configured in this build. Use a downloaded road pack that covers the trip.')
    :error.message==='routing-quota'
      ?say('خدمة المسارات مشغولة حاليًا. جرّب بعد شوية أو استخدم الطرق المحمّلة.','Online routing is busy. Try again shortly or use downloaded roads.')
     :error.name==='AbortError'
      ?say('انتهت مهلة طلب المسار. حاول تاني.','The route request timed out. Try again.')
      :error.message==='no-route'
       ?say('لم نجد مسارًا لهذه الوجهة. اختر نقطة أخرى أو حاول تاني.','No route was found. Choose another point or try again.')
       :say('خدمة حساب المسار غير متاحة. حاول تاني.','Routing is unavailable. Try again.');
    if(recalculate&&(isOffline()||nativePlan||savedRouteOnly)){
     offlineRerouteBlocked=true;
     const offlineReason=offlineDetourNotice();
     setText(status,offlineReason);showWaiting(offlineReason);
     return;
    }
    status.textContent=reason;
    if(recalculate)showWaiting(reason);
    else{showPreview();showRetry(previewRoute)}
   }finally{if(routeRequest===controller){navMetrics[recalculate?'rerouteMs':'routeMs']=measureNow()-routeMeasureAt;routeRequest=null;requesting=false;calculate.disabled=!destination;if(!guiding&&guidance.dataset.mode==='preview')start.disabled=!route||!isFresh();syncPlan()}}
  }
  function simplifyRouteLine(points,max=2000){
   if(points.length<=max)return points;
   return Array.from({length:max},(_,i)=>points[Math.round(i*(points.length-1)/(max-1))]);
  }
  function distinctRoutes(routes){
   const unique=[],seen=new Set();
   for(const candidate of routes||[]){
    const coords=candidate?.geometry?.coordinates;
    if(!Array.isArray(coords)||coords.length<2)continue;
    const key=JSON.stringify(coords);
    if(seen.has(key))continue;
    seen.add(key);unique.push(candidate);
    if(unique.length>=3)break;
   }
   return unique;
  }
  function refreshRouteChoices(){
   const show=routeChoicesOpen&&(!guiding||!nativePlanActive())&&(guiding||routeChoices.length>1);
   alternatives.hidden=!show;
   routeChoiceToggle.hidden=guiding?nativePlanActive():routeChoices.length<2;
   routeChoiceToggle.setAttribute('aria-expanded',String(show));
   for(const layer of routeChoiceLayers)layer.remove?.();
   routeChoiceLayers=[];
   alternatives.replaceChildren();
   const data=[];
   if(show){
    const title=doc.createElement('strong');title.textContent=say('اختيار المسار','Choose a route');alternatives.append(title);
    if(routeChoices.length<2){const empty=doc.createElement('p');empty.textContent=say('مفيش مسارات بديلة معروضة حاليًا.','No alternative routes are shown right now.');alternatives.append(empty);}
    routeChoices.forEach((candidate,index)=>{
     const selected=candidate===route;
     const description=fmtMinutes(candidate.duration)+' · '+fmtDistance(candidate.distance);
     const b=button(description,()=>chooseRoute(index),alternatives);
     b.setAttribute('aria-pressed',String(selected));
     b.className=selected?'tabloh-route-choice-selected':'tabloh-route-choice-other';
     if(selected)return;
     const points=simplifyRouteLine(candidate.geometry.coordinates);
     data.push({index,revision:routeChoiceRevision,points});
     if(!nativeMap&&map&&L.polyline){
      const layer=L.polyline(points.map(([x,y])=>[y,x]),{renderer:routeRenderer,color:alternateRouteTint,weight:6,opacity:.9,dashArray:'8 7',bubblingMouseEvents:false}).addTo(map);
      layer.on?.('click',()=>chooseRoute(index));routeChoiceLayers.push(layer);
     }
    });
    routeLayer?.bringToFront?.();remainingLayer?.bringToFront?.();routeTipLayer?.bringToFront?.();positionMarker?.bringToFront?.();
   }
   nativeMap?.routeAlternatives(data);
   resizeMap();
  }
  function setRouteChoices(routes,approximate=false){
   routeChoices=routes;routeChoicesApproximate=approximate;routeChoicesOpen=false;routeChoiceRevision++;
   refreshRouteChoices();
  }
  function setRouteChoicesOpen(open){
   if(routeChoicesOpen===open)return;
   if(!open)refreshingChoices?.abort();
   if(open){
    panel.classList.remove('tabloh-map-show-options');
    openPicker.setAttribute('aria-expanded','false');input.blur?.();
   }
   routeChoicesOpen=open;refreshRouteChoices();
  }
  function chooseRoute(index){
   const next=routeChoices[index];
   if(!safe()||!routeChoicesOpen||!destination||requesting||!next||next===route)return;
   if(guiding){
    if(!isFresh()||core.meters(next.geometry.coordinates[0],position)>70||core.progress(next,position).away>70){
     status.textContent=offlineMode||root.navigator.onLine===false?say('اختيار طريق بديل من موقعك الحالي يحتاج اتصال. المسار الحالي مستمر.','Choosing an alternative from your current location needs a connection. Current guidance continues.'):say('موقعك اتغير. هنحسب الطرق من موقعك الحالي.','Your location changed. Refreshing routes from your current position.');
     void refreshLiveRoutes();return;
    }
    cancelVoice();useRoute(next,false);setRouteChoicesOpen(false);return;
   }
   useRoute(next,true,routeChoicesApproximate);
  }
  async function refreshLiveRoutes(){
   if(!guiding||requesting||!isFresh()||!destination||!routeChoicesOpen||offlineMode||savedRouteOnly||nativePlanActive()||root.navigator.onLine===false)return;
   const mark=generation,origin=[...position],target=[...destination],controller=new AbortController();
   refreshingChoices=controller;routeRequest=controller;requesting=true;calculate.disabled=true;
   try{
    const next=distinctRoutes(await routeForMap({from:origin,to:target,alternatives:true},{signal:controller.signal,online:true,native:!!nativeMap}));
    if(mark!==generation||!guiding||!routeChoicesOpen||!isFresh()||core.meters(origin,position)>70)return;
    // Keep current guidance intact until the user chooses a newly calculated option.
    routeChoices=[route,...next.filter(candidate=>JSON.stringify(candidate.geometry.coordinates)!==JSON.stringify(route.geometry.coordinates))].slice(0,3);
    routeChoiceRevision++;refreshRouteChoices();
   }catch{if(mark===generation&&routeChoicesOpen)status.textContent=say('تعذر تحديث الطرق البديلة. المسار الحالي مستمر.','Could not refresh alternatives. Current guidance continues.')}
   finally{if(refreshingChoices===controller)refreshingChoices=null;if(routeRequest===controller){routeRequest=null;requesting=false;calculate.disabled=!destination}}
  }
  function fitPreview(){
   const all=routeChoicesOpen&&routeChoices.length>1?routeChoices.flatMap(candidate=>simplifyRouteLine(candidate.geometry.coordinates)):null;
   if(nativeMap){if(all)nativeMap.fit(all);else nativeMap.fitRoute();return;}
   if(!routeLayer)return;
   previewFitPending=true;resizeMap();
  }
  function fitLeafletPreview(){
   const all=routeChoicesOpen&&routeChoices.length>1?routeChoices.flatMap(candidate=>simplifyRouteLine(candidate.geometry.coordinates)):null;
   const landscape=root.innerWidth>=580&&root.innerWidth>root.innerHeight;
   const sidebar=!planBar.hidden&&panel.classList.contains('tabloh-map-expanded')?planBar.getBoundingClientRect():null;
   const inset=sidebar&&landscape?Math.min(sidebar.width+14,(map.getSize?.().x||root.innerWidth)*.42):20;
   const options={animate:false,maxZoom:18,paddingTopLeft:[24,sidebar&&!landscape?Math.min(175,sidebar.height+50):38],paddingBottomRight:[inset,routeChoicesOpen&&!landscape?145:30]};
   map.fitBounds(all?all.map(([x,y])=>[y,x]):routeLayer.getBounds(),options);
  }
  function syncRoutePaint(reset=false){
   if(!mapIsVisible()||!route)return;
   const points=route.geometry.coordinates;
   if(nativeMap){
    const index=!reset&&guiding?pendingRouteIndex:0;
    if(paintedRouteIndex!==index){paintedRouteIndex=index;nativeMap.routeProgress(index,points.length);}
    return;
   }
   if(!routeLayer||!remainingLayer||!routeTipLayer)return;
   const index=reset||!guiding?0:guidance.dataset.mode==='live'
    ?routeCutForMarker(route,markerPoint,matched,paintedRouteIndex):paintedRouteIndex;
   if(paintedRouteIndex===index)return;
   const wasProgress=paintedRouteIndex>0;
   paintedRouteIndex=index;
   if(wasProgress!==(index>0))routeLayer.setStyle?.({color:index>0?completedRouteTint:routeTint(),weight:index>0?5:8,opacity:index>0?.72:.98});
   const segment=index>0?Math.floor(index):-1;
   if(segment!==paintedTailSegment){
    paintedTailSegment=segment;
    const tail=segment>=0?points.slice(segment+1):[];
    remainingLayer.setLatLngs?.(tail.length>1?tail.map(([x,y])=>[y,x]):[]);
   }
   // Only move the short leading piece of the blue line on an animation
   // frame; rebuild its unchanged suffix only when crossing a vertex.
   routeTipLayer.setLatLngs?.(segment>=0&&segment<points.length-1
    ?[interpolatePoint(points[segment],points[segment+1],index-segment),points[segment+1]].map(([x,y])=>[y,x]):[]);
  }
  const geoapifyAttribution='Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a>';
  let routeCreditMap=null;
  function syncRouteAttribution(r){
   const leaf=r?.provider==='geoapify'&&!nativeMap&&map?.attributionControl?map:null;
   if(routeCreditMap&&routeCreditMap!==leaf){
    routeCreditMap.attributionControl?.removeAttribution?.(geoapifyAttribution);routeCreditMap=null;
   }
   if(leaf&&routeCreditMap!==leaf&&leaf.attributionControl.addAttribution){
    leaf.attributionControl.addAttribution(geoapifyAttribution);routeCreditMap=leaf;
   }
  }
  function paintRouteLayers(r){
   syncRouteAttribution(r);
   const coords=r.geometry.coordinates;
   if(nativeMap)nativeMap.route(coords);else{routeLayer?.remove();remainingLayer?.remove();routeLayer=L.geoJSON(r.geometry,{style:{renderer:routeRenderer,color:routeTint(),weight:8,opacity:.98,lineCap:'round',lineJoin:'round'},interactive:false}).addTo(map);routeTipLayer?.remove();const style={renderer:routeRenderer,color:routeTint(),weight:8,opacity:.98,lineCap:'round',lineJoin:'round',interactive:false};remainingLayer=L.polyline?.([],style)?.addTo(map);routeTipLayer=L.polyline?.([],style)?.addTo(map);paintedTailSegment=-1;paintedRouteIndex=0;positionMarker?.bringToFront?.();}
   paintedRouteIndex=0;
  }
  function useRoute(r,preview,approximate=false){
   plannedVia=(r.tablohVia||[]).map(point=>point.slice());remainingVia=plannedVia.map(point=>point.slice());
   route=r;refreshSavedActions();routeRevision++;const coords=r.geometry.coordinates,count=Math.min(192,coords.length);summaryPoints=Array.from({length:count},(_,i)=>{const [lon,lat]=coords[Math.round(i*(coords.length-1)/(count-1))];return {lat,lon}});resetJourney();
   paintRouteLayers(r);refreshRouteChoices();
   root.dispatchEvent(new CustomEvent('tabloh-navigation-route',{detail:{destination:[...destination],distance:r.distance,duration:r.duration,routeRevision}}));
   syncDownloadedMap();refreshTripOffer();
   if(preview){showPreview();fitPreview();status.textContent=r.source==='downloaded'?say('مسار من الطرق المحمّلة: ','Route from downloaded roads: ')+r.area:offlineMode?say('مسار محلي من بيانات الطرق المحمّلة.','Local route from downloaded roads.'):say('اختَر «بدء التوجيه» عند الاستعداد.','Choose Start guidance when ready.')}
   else{offlineRerouteBlocked=false;saveTripSession();updateProgress(false);maybeDownloadTrip()}
   syncPlan();
   if(preview&&approximate)status.textContent=say('المعاينة من موقع تقريبي. بدء التوجيه يحتاج قراءة أدق.','Approximate location used for preview. Guidance requires a more accurate fix.');
  }
  let tripCheckpointAt=0,pendingTripResume=null;
  function clearTripSession(){pendingTripResume=null;try{root.sessionStorage?.removeItem(TRIP_SESSION_KEY)}catch{}}
  function saveTripSession(){
   if(!guiding||!route||!destination||savedRouteOnly)return;
   try{
    tripCheckpointAt=Date.now();
    const value=JSON.stringify({at:tripCheckpointAt,destination,label:cleanName(selectedText,200),
     active:true,zoom:map?.getZoom?.(),manualZoom,along:matched,fix:matchedFix,remainingStops:remainingVia.length,route:{
     distance:route.distance,duration:route.duration,geometry:route.geometry,legs:route.legs,
     source:route.source==='downloaded'?'downloaded':undefined,provider:route.provider==='geoapify'?'geoapify':undefined,area:cleanName(route.area,100),
     ...(route.tablohNativePlan===true?{tablohNativePlan:true,tablohCosting:route.tablohCosting,tablohVia:route.tablohVia}:{})
    }});
    if(value.length<=TRIP_MAX_BYTES)root.sessionStorage?.setItem(TRIP_SESSION_KEY,value);else clearTripSession();
   }catch{clearTripSession()}
  }
  function restoreTripPreview(){
   try{
    const stored=root.sessionStorage?.getItem(TRIP_SESSION_KEY);
    if(!stored)return;
    if(stored.length>TRIP_MAX_BYTES){clearTripSession();return}
    const saved=JSON.parse(stored),age=Date.now()-saved.at;
    if(!Number.isFinite(age)||age<0||age>TRIP_AGE_MS||!validPoint(saved.destination)){clearTripSession();return}
    const savedRoute=core.route(saved.route);
    const viaCount=savedRoute.tablohVia?.length||0,remaining=saved.remainingStops??viaCount;
    if(savedRoute.tablohNativePlan===true&&(!nativeTrip||!['auto','motorcycle'].includes(savedRoute.tablohCosting)||!Array.isArray(savedRoute.tablohVia)||!Number.isInteger(remaining)||remaining<0||remaining>viaCount)){clearTripSession();return}
    if(core.meters(saved.destination,savedRoute.geometry.coordinates.at(-1))>300){clearTripSession();return}
    select(saved.destination,cleanName(saved.label,200));routingCosting=savedRoute.tablohNativePlan===true?savedRoute.tablohCosting:'auto';useRoute(savedRoute,true);
    if(saved.active===true){
     pendingTripResume={manualZoom:saved.manualZoom===true,zoom:Number.isFinite(saved.zoom)?Math.max(2,Math.min(21,saved.zoom)):16,along:Number.isFinite(saved.along)?Math.max(0,Math.min(savedRoute.length,saved.along)):null,fix:validPoint(saved.fix)?saved.fix:null,route:savedRoute,remainingStops:remaining};
     setText(status,say('تم استرجاع الرحلة. مستني إشارة موقع حديثة لاستكمال التوجيه.','Trip restored. Waiting for a fresh location fix to resume guidance.'));
     if(isFresh())resumeTripFromFix();
    }else setText(status,say('تم استرجاع المسار. اضغط «ابدأ» بعد تحديد موقعك.','Route restored. Choose Start guidance after getting your location.'));
    if(!isFresh())void requestLocation(false);
   }catch{clearTripSession()}
  }
  function offlineDetourNotice(){
   if(savedRouteOnly)return say('خرجت من المسار المحفوظ. يلزم طرق محمّلة بتغطي مكانك لإعادة الحساب.','You left the saved route. Rerouting requires downloaded roads that cover your location.');
   return nativePlanActive()?say('خارج المسار • تحتاج طرقًا محمّلة تغطي نوع المركبة والمحطات المتبقية.','Off route • downloaded roads must cover the vehicle type and remaining stops.'):say('خارج المسار • إعادة الحساب تحتاج إنترنت أو طرق محمّلة تغطي موقعك.','Off route • recalculation needs internet or downloaded roads covering your location.');
  }
  function resumeTripFromFix(){
   const saved=pendingTripResume;
   if(!saved||saved.route!==route||!isFresh()||requesting)return false;
   pendingTripResume=null;
   const hint=saved.along===null?null:{along:saved.along,forward:saved.fix?Math.max(90,core.meters(saved.fix,position)*1.75+45):100};
   const current=core.progress(route,position,hint);
   if(current.away>70){
    setText(status,say('موقعك الحالي بعيد عن المسار المحفوظ. احسب الطريق من موقعك.','You are away from the saved route. Recalculate from your location.'));
    return false;
   }
   beginGuidance(null,{...saved,along:current.along});return guiding;
  }
  function beginGuidance(_event,saved=null){
   if((!saved&&!safe())||startPoint)return;
   if(!route||!isFresh()||requesting){start.disabled=!route||!isFresh();return}
   if(core.progress(route,position).away>70){status.textContent=say('موقعك بعيد عن المعاينة. احسب المسار من موقعك الحالي.','You are away from the preview route. Calculate from your current location.');return}
   if(!saved)rememberRecent(destination,selectedText);
   // A manual map preview must not pin the next driving session to one governorate.
   if(viewMapPack){viewMapPack=null;syncGovernorate(freshMapFix(),true);}
   const via=route.tablohVia||[];remainingVia=via.slice(via.length-(saved?.remainingStops??via.length)).map(point=>point.slice());
   lastNavAlert='';lastNavAlertAt=0;cancelMapFollow(true);tripStart.hidden=true;tripOffer.hidden=true;previewFitPending=false;guiding=true;refreshSavedActions();following=true;panel.classList?.remove('tabloh-map-show-options');openPicker.setAttribute('aria-expanded','false');resizeMap();stage.classList?.add('tabloh-guiding');resetNearby();start.hidden=true;calculate.hidden=true;stopButton.hidden=false;start.disabled=true;setRouteChoicesOpen(false);resetJourney();lastReroute=0;
   if(saved&&Number.isFinite(saved.along)){matched=saved.along;matchedFix=position;}else if(core.meters(route.geometry.coordinates[0],position)<=70){matched=0;matchedFix=route.geometry.coordinates[0]}
   compass?.setExploring(false);refreshFollow();
   mapZoom=16;speedCameraZoom=16;holdTurnUntil=0;heldTurnZoom=null;lastZoomAt=Date.now();manualZoom=false;autoZoom=true;
   if(saved?.manualZoom){manualZoom=true;mapZoom=saved.zoom;}
   else if(preferredZoom()){manualZoom=true;mapZoom=preferredZoom()}
   try{map.setView([position[1],position[0]],mapZoom,{animate:false})}finally{autoZoom=false}
   compass?.setGuidance(true);nativeMap?.recenter(position,latestHeading);
   if(mapIsVisible())paintFix(latestHeading,0,null,position);
   autoTried='';offlineRerouteBlocked=false;saveTripSession();updateProgress(false);maybeDownloadTrip();if(!quickPanel.hidden)closeQuick();syncPlan();
  }
  let lastNavAlert='',lastNavAlertAt=0;
  function announceNavAlert(key,text){
   if(voiceMode==='mute'||!guiding||doc.hidden)return;
   const now=Date.now();
   if(lastNavAlert===key&&now-lastNavAlertAt<45000)return;
   lastNavAlert=key;lastNavAlertAt=now;void speak(text);
  }
  function showWaiting(text,phase='waiting'){
   const wasWaiting=guidance.dataset.mode==='waiting';
   guidance.dataset.mode='waiting';setText(distanceLabel,'');setText(cue,text);setText(progress,'');
   if(!wasWaiting)cancelVoice();
   setText(status,'');emitSummary(phase);
  }
  function waitForNavigationFix(){
   const notice=say('في انتظار إشارة موقع حديثة','Waiting for a fresh location fix');
   showWaiting(notice);
   announceNavAlert('gps',say('إشارة الموقع ضعيفة','Location signal is weak'));
  }
  function updateProgress(isNewFix=true){
   if(!route)return;
   if(!guiding){start.disabled=!isFresh();refreshContinueOnline();syncPlan();return}
   if(!isFresh()){waitForNavigationFix();return}
   const p=core.upcoming(route,position,{along:matched,lastPoint:matchedFix,stepIndex,accuracy:positionAccuracy,speed:positionSpeed,confirmedStops:(route.tablohVia?.length||0)-remainingVia.length});
   if(p.offRoute){
    if(isNewFix){if(p.missedWaypoint||p.away>70+Math.min(35,positionAccuracy||0)*.55)offRoute++;else offRoute=0;}
    if((isOffline()||nativePlanActive()||savedRouteOnly)&&offlineRerouteBlocked&&!requesting&&(offRoute<3||Date.now()-lastReroute<30000)){
     const notice=offlineDetourNotice();showWaiting(notice);announceNavAlert('offline-detour',notice);return;
    }
    if((offRoute>=3&&Date.now()-lastReroute>=30000)||requesting){showWaiting(say('جارٍ إعادة حساب المسار…','Recalculating route…'),'rerouting');if(!requesting){announceNavAlert('reroute',say('جارٍ إعادة حساب الطريق','Recalculating your route'));void calculateRoute(true)}}
    else showWaiting(say('خارج المسار • في انتظار إعادة التوجيه','Off route • waiting for reroute'));
    return
   }
   if(isNewFix&&requesting&&routeRequest&&routeRequest!==refreshingChoices){
    // A fix on the existing route takes precedence over an in-flight reroute.
    generation++;routeRequest.abort();routeRequest=null;requesting=false;calculate.disabled=!destination;
   }
   offlineRerouteBlocked=false;
   matched=Math.max(matched??0,p.along);matchedFix=position;offRoute=0;stepIndex=p.index;
   if(matched>=lastPaintAt+15){
    pendingRouteIndex=routeIndexAt(route.cumulative,matched);
    routeIndex=pendingRouteIndex/(route.cumulative.length-1)*(summaryPoints.length-1);
    lastPaintAt=matched;syncRoutePaint();
   }
   const words=p.waypoint?(p.waypointReached?say('وصلت إلى محطة • استكمل الرحلة','Stop reached • continue your trip'):say('استمر إلى المحطة التالية','Continue to the next stop')):p.step.maneuver.type==='arrive'&&!p.arrived?say('استمر إلى الوجهة','Continue to destination'):core.instruction(p.step,en?'en':'ar');
   if(p.waypointReached&&remainingVia.length){remainingVia.shift();stepIndex=Math.min(route.steps.length-1,p.index+1);saveTripSession()}
   guidance.hidden=false;guidance.dataset.mode='live';
   if(!nativeMap)syncRoutePaint();
   if(p.arrived)guidance.dataset.mode='arrived';
   setText(distanceLabel,p.arrived?'':fmtDistance(p.metersToTurn));
   setText(cue,words);
   setText(progress,p.arrived?'':fmtDistance(p.remaining)+' · '+fmtMinutes(p.seconds)+' · '+say('الوصول','ETA')+' '+arrivalClock.format(Date.now()+p.seconds*1000));
   const installed=tripCoverageReady||offlineMode;
   setText(status,isOffline()
    ?installed?say('بدون نت • طرق الرحلة محمّلة.','Offline • trip roads downloaded.'):say('بدون نت • التوجيه مستمر على المسار الحالي.','Offline • following the current route.')
    :installed?say('طرق الرحلة محمّلة • إعادة الحساب ممكن داخل التغطية.','Trip roads downloaded • rerouting possible within coverage.')
     :route.source==='downloaded'?say('توجيه على الطرق المحمّلة • الوقت تقديري.','Guidance on downloaded roads • estimated time.'):say('الوقت تقديري ولا يشمل الزحام اللحظي.','Estimated time without live traffic.'));
   const turn=turnCue(p.step.maneuver,p.arrived);
   emitSummary(p.arrived?'arrived':'guidance',turn,p.step.maneuver.location,!p.arrived&&p.metersToTurn<=600?approachLanes(p.step):[]);
   const key=p.index+':'+p.stage;
   if(voiceMode==='full'&&p.stage&&!spoken.has(key)){
    spoken.add(key);if(p.stage==='now')spoken.add(p.index+':advance');
    const spokenDistance=format.format(Math.max(5,Math.round(p.metersToTurn/10)*10));
    const voiceLine=p.waypoint?words:en?(p.stage==='advance'?'In '+spokenDistance+' meters, '+words:p.stage==='now'?'Now, '+words:words):arabicVoice(p.step,p.stage,Math.ceil(p.metersToTurn/5)*5);
    void speak(voiceLine);
   }
   if(p.arrived&&voiceMode==='alerts')announceNavAlert('arrived',say('وصلت إلى وجهتك','You have arrived'));
   // Keep the arrival result visible; background noise cannot restart directions.
   if(p.arrived){cancelMapFollow(true);clearTripSession();pauseAutoTrip();guiding=false;refreshSavedActions();nativeMap?.preview();following=false;stage.classList?.remove('tabloh-guiding');calculate.hidden=false;start.disabled=true;stopButton.hidden=false}
  }
  let nativeVoice,nativeVoiceStateListener=null,nativeVoiceListener,webVoice,voiceRequestEpoch=0;
  function voiceUnavailable(){
   navMetrics.lastError='voice-unavailable';
   status.textContent=say('الصوت غير متاح؛ التعليمات المكتوبة مستمرة.','Voice unavailable; written guidance remains active.');
  }
  async function speak(words){
   if(doc.hidden||voiceMode==='mute')return;
   const voiceEpoch=++voiceRequestEpoch;
   try{
    const levels=root.TablohMediaLevels;
    const volume=levels?.voiceVolume?.(levels.read(root.localStorage))??1;
    if(volume===0)return;
    const cap=root.Capacitor;
    if(cap?.isNativePlatform?.()&&cap.isPluginAvailable?.('TablohNavigation')){
     if(!nativeVoice){
      nativeVoice=root.TablohDriveNative?.plugin('TablohNavigation')||cap.registerPlugin('TablohNavigation');
      nativeVoiceListener=nativeVoice.addListener?.('navigationVoiceError',()=>{if(guiding&&voiceMode!=='mute')voiceUnavailable()});
      nativeVoiceStateListener=nativeVoice.addListener?.('navigationVoiceState',event=>root.TablohMediaStreams?.nativeGuidanceState?.(event));
     }
     await nativeVoiceStateListener?.catch?.(()=>{});
     // Arrival ends guidance synchronously; allow its final cue, but never a cancelled or superseded request.
     if(doc.hidden||voiceEpoch!==voiceRequestEpoch||voiceMode==='mute')return;
     await nativeVoice.speak({text:words,lang:en?'en':'ar-EG',volume,offline:offlineMode||root.navigator.onLine===false});
    }else if(root.speechSynthesis&&root.TablohGuidanceAudio){
     webVoice??=root.TablohGuidanceAudio.create({synthesis:root.speechSynthesis,
      begin:maxMs=>root.TablohMediaStreams?.beginGuidance?.(maxMs),onUnavailable:voiceUnavailable});
     const message=new SpeechSynthesisUtterance(words);
     message.volume=volume;
     const egyptian=en?null:root.speechSynthesis.getVoices?.().find(v=>v.lang.toLowerCase().replace('_','-')==='ar-eg'&&((!offlineMode&&!savedRouteOnly&&root.navigator.onLine!==false)||v.localService));
     if(egyptian)message.voice=egyptian;
     message.lang=en?'en':egyptian?'ar-EG':'ar';message.rate=en?1:.93;
     webVoice.speak(message);
    }else voiceUnavailable();
   }catch{voiceUnavailable()}
  }
  root.addEventListener('tabloh-media-levels-change',event=>{
   if(event.detail?.levels?.guidance===0)cancelVoice();
  });
  root.addEventListener('pagehide',()=>{cancelVoice();nativeVoiceListener?.then(listener=>listener.remove()).catch(()=>{});nativeVoiceStateListener?.then(listener=>listener.remove()).catch(()=>{});root.TablohMediaStreams?.clearNativeGuidance?.()});
  function ensureLocation(prompt=true){
   if(!enabled||doc.hidden)return;
   const gps=root.TablohGpsScreen;
   if(gps?.acquireNavigation||gps?.locate){
    sharedLocation=true;
    return gps.acquireNavigation?gps.acquireNavigation(prompt):gps.locate();
   }
   if(watch!==null||!prompt&&!suspendedFollow)return;
   const token=++locationGeneration;
   try{
    const provider=root.navigator.geolocation;
    if(root.Capacitor?.isNativePlatform?.()||!provider)throw Error('location-unavailable');
    const onPosition=(p,error)=>{if(token===locationGeneration&&!doc.hidden)acceptFix(p,error)};
    watch=provider.watchPosition(p=>onPosition(p),e=>{
     if(token!==locationGeneration||doc.hidden)return;
     if(e?.code===1)void releaseNavigationWatch();
     acceptFix(null,e);
    },{enableHighAccuracy:true,maximumAge:0,timeout:20000});
   }catch{locationUnavailable(say('تعذر الوصول للموقع. راجع الإذن والإشارة.','Location unavailable. Check permission and signal.'))}
  }
  let sharedLocation=false,lastKnown=null,markerPoint=null,frame=null,detachPan=null;
  const course=root.TablohGpsSpeed?.createCourseTracker();
  const motionFix=createMotionFixFilter(core.meters);
  const lastLocationText=()=>say('GPS منقطع · آخر موقع معروف','No GPS signal • Last known location');
  const reducedMotion=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
  function cancelMotion(){
   if(frame!==null){root.cancelAnimationFrame?.(frame);frame=null}
   detachPan?.();
  }
  function refreshMapOverlays(){
   if(!mapIsVisible()||nativeMap)return;
   const vehicle=markerPoint?[markerPoint[1],markerPoint[0]]:null;
   turnMarker.draw(map,visibleTurn,vehicle);refreshFollow();
  }
  function paintMarker(point){
   markerPoint=point;positionMarker?.setLatLng([point[1],point[0]]);
   if(guiding)syncRoutePaint();
   refreshMapOverlays();
  }
  function canInterpolate(next,previousAt){
   const delta=(mapFix?.timestamp||positionAt)-previousAt;
   return markerPoint&&previousAt&&delta>0&&delta<=6000&&core.meters(markerPoint,next)<=240&&!reducedMotion();
  }
  function moveMarker(next,previousAt){
   cancelMotion();const from=markerPoint,delta=(mapFix?.timestamp||positionAt)-previousAt;
   if(!canInterpolate(next,previousAt)||!root.requestAnimationFrame){paintMarker(next);return}
   const duration=Math.max(280,Math.min(900,delta*.72));let started=null;
   const tick=now=>{if(started===null)started=now;const progress=Math.min(1,(now-started)/duration);paintMarker(interpolatePoint(from,next,progress));frame=progress<1?root.requestAnimationFrame(tick):null};
   frame=root.requestAnimationFrame(tick);
  }
  function followFix(point,latlng,previousAt){
   cancelMotion();map.stop?.();
   const from=markerPoint,span=map.distance(map.getCenter(),latlng);
   if(span<1||!canInterpolate(point,previousAt)||!map.off||!map.once){
    paintMarker(point);map.panTo(latlng,{animate:false});return;
   }
   const move=()=>paintMarker(interpolatePoint(from,point,1-map.distance(map.getCenter(),latlng)/span));
   const finish=()=>{detachPan?.();paintMarker(point)};
   detachPan=()=>{map.off('move',move);map.off('moveend',finish);detachPan=null};
   map.on('move',move);map.once('moveend',finish);
   map.panTo(latlng,{animate:true,duration:.55,easeLinearity:.35});
  }
  function acceptFix(p,error,shared=false){
   if(error){
    if(error?.code===1){navPermission='denied';navMetrics.lastError='location-denied';}
    else navMetrics.lastError='location-unavailable';
    if([2,3].includes(error?.code)&&isFresh()){
     status.textContent=say('إشارة الموقع ضعيفة مؤقتًا.','Location signal temporarily weak.');return;
    }
    if(recenterPending||previewAfterFix||pendingNear){
     if([2,3].includes(error?.code))return;
     locationUnavailable(say('تعذّر الحصول على الموقع. راجع الإذن والإشارة.','Unable to get location. Check permission and signal.'));
    }else status.textContent=lastKnown?lastLocationText():say('الموقع غير متاح؛ الإرشاد ينتظر إشارة حديثة.','Location unavailable; guidance is waiting for a fresh fix.');
    clearFix();return;
   }
   const c=p?.coords,now=Date.now(),timestamp=p?.timestamp;
   if(!c||!Number.isFinite(timestamp)||timestamp>now+2000||now-timestamp>FIX_AGE_MS||
      !Number.isFinite(c.accuracy)||c.accuracy<0||c.accuracy>150)return;
   const point=[c.longitude,c.latitude];
   if(!core.valid(point)||timestamp<mapFixAt||(timestamp===mapFixAt&&(!mapFix||c.accuracy>=mapFix.accuracy)))return;
   const reliable=!c.approximatePermission&&c.accuracy<=50;
   if(reliable&&!motionFix.accept(point,timestamp,c.accuracy))return;
   lastMeasureFix={at:timestamp,accuracy:c.accuracy};
   navPermission=c.approximatePermission===true?'approximate':'precise';
   if(gpsMeasureStart!==null&&c.approximatePermission!==true&&c.accuracy<=50){navMetrics.firstFixMs=measureNow()-gpsMeasureStart;gpsMeasureStart=null;}
   mapFix={point,timestamp,accuracy:c.accuracy,approximatePermission:c.approximatePermission===true};mapFixAt=timestamp;
   mapBox.classList.remove('tabloh-map-stale');
   if(c.approximatePermission){position=null;positionAt=0;positionAccuracy=null;positionSpeed=null;}
   const speed=reliable&&Number.isFinite(c.speed)&&c.speed>=0&&c.speed<=100?c.speed:null;
   const kmh=speed===null?null:Math.round(speed*3.6);
   if(!shared)root.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'navigation',kmh,timestamp}}));
   const heading=reliable?(shared?c.heading:course?course.direction({lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,heading:c.heading,timestamp},speed):c.heading):null;
   const trustworthyHeading=validHeading(heading)&&(shared||kmh>=4)?heading:null;
   const render=reliable||!guiding||!lastKnown;
   const display=render?motionFix.display(point,timestamp,c.accuracy,speed,trustworthyHeading):null;
   if(display){lastKnown=display.point;latestHeading=display.heading;}
   if(reliable&&timestamp>positionAt){position=point;positionAt=timestamp;positionAccuracy=c.accuracy;positionSpeed=speed;}
   if(reliable){guideCameraZoom(kmh);syncGovernorate(mapFix);}
   if(display)useTrialFix({lon:display.point[0],lat:display.point[1],timestamp,heading:latestHeading});
   const recenter=recenterPending,preview=previewAfterFix,near=reliable?pendingNear:null;
   if(guiding&&!following&&mapFollowDue&&now>=mapFollowDue&&mapIsVisible()&&reliable&&!mapPointers.size&&!nativeMapTouch){
    centerOnPosition([display.point[1],display.point[0]]);
   }else if(display){
    const {point:visual,previousAt}=display;
    if(mapIsVisible())paintFix(latestHeading,previousAt,kmh,visual);
    else if(nativeMap&&liveCard&&!panel.open&&!doc.hidden&&!standby&&compactLayoutAllowed())nativeMap.catchUpCompact(visual,latestHeading,previousAt);
    else if(nativeMap)nativeMap.vehicle(visual,false,previousAt);
   }
   if(recenter||preview||near)cancelLocationWait();
   if(near)void searchNearby(near);
   if(preview&&destination&&!guiding){if(safe())void calculateRoute();return;}
   if(!route&&!requesting&&retryAction!==previewRoute)status.textContent=reliable?say('تم تحديد موقعك. اختَر وجهة لمعاينة المسار.','Location ready. Choose a destination to preview a route.'):say('موقع تقريبي · المعاينة متاحة؛ الإرشاد يحتاج قراءة أدق.','Approximate location · Preview is available; guidance needs a more accurate fix.');
   if(reliable&&resumeTripFromFix())return;
   if(guidance.dataset.mode==='arrived')return;
   if(reliable||!isFresh())updateProgress(reliable);
   if(reliable&&guiding&&now-tripCheckpointAt>=30000)saveTripSession();
  }
  let speedCameraZoom=16,holdTurnUntil=0,heldTurnZoom=null,autoZoomPending=false;
  function guideCameraZoom(kmh){
   if(!guiding||!following||manualZoom)return;
   const now=Date.now(),speedZoom=zoomForSpeed(kmh,speedCameraZoom);
   if(now-lastZoomAt>=8000&&speedZoom!==speedCameraZoom){speedCameraZoom=speedZoom;lastZoomAt=now;}
   const step=route?.steps?.[stepIndex];
   const approach=matched===null?null:turnZoom(step,Math.max(0,route?.maneuverAlong?.[stepIndex]-matched),kmh);
   if(approach!==null){heldTurnZoom=approach;holdTurnUntil=now+2200;}
   else if(now>=holdTurnUntil)heldTurnZoom=null;
   mapZoom=heldTurnZoom===null?speedCameraZoom:Math.min(speedCameraZoom,heldTurnZoom);
  }
  function paintTrackedFix(point,heading,immediate=false){
   return compass?.track([point[1],point[0]],heading,mapFix?.timestamp??positionAt,(drawn,bearing)=>{paintMarker([drawn[1],drawn[0]]);paintVehicle(positionMarker,map,Number.isFinite(heading)?bearing:null)},immediate);
  }
  function paintFix(heading,previousAt,kmh=null,point=position){
   if(nativeMap){
    if(recenterPending&&safe()){centerOnPosition([point[1],point[0]]);return;}
    if(following){
     nativeMap.follow(point,heading,guiding&&!manualZoom?mapZoom:map.getZoom(),!reducedMotion(),previousAt);
    }else nativeMap.vehicle(point,false,previousAt);
    return;
   }
   const latlng=[point[1],point[0]],drawPoint=markerPoint?[markerPoint[1],markerPoint[0]]:latlng;
   if(!guiding)compass?.update(heading);
   if(!positionMarker?.setIcon&&L.marker&&L.divIcon){
    positionMarker?.remove();
    positionMarker=L.marker(drawPoint,{interactive:false,keyboard:false,zIndexOffset:450,icon:vehicleIcon(L)}).addTo(map);
   }else if(!positionMarker)positionMarker=L.circleMarker(drawPoint,{renderer:routeRenderer,radius:7,color:'#fff',fillColor:'#1166da',fillOpacity:1,weight:2,interactive:false}).addTo(map);
   if(!guiding||!following||!compass)paintVehicle(positionMarker,map,heading);
   if(recenterPending&&safe()){
    cancelMotion();paintMarker(point);centerOnPosition(latlng);return;
   }
   if(following){
    if(guiding&&compass){
     if(!manualZoom&&!autoZoomPending&&map.getZoom()!==mapZoom){
      autoZoom=autoZoomPending=true;
      try{map.setZoomAround(markerPoint?[markerPoint[1],markerPoint[0]]:latlng,mapZoom,{animate:!reducedMotion()})}
      finally{autoZoom=false;}
     }
     if(paintTrackedFix(point,heading,!previousAt))return;
    }
    const target=latlng;
     if(guiding&&!manualZoom&&map.getZoom()!==mapZoom){
      cancelMotion();paintMarker(point);
      autoZoom=true;
     try{map.setView(followCenter(map,latlng,heading,compass?.followsHeading(),mapZoom),mapZoom,{animate:false})}finally{autoZoom=false}
     return;
    }
    if(map.distance(map.getCenter(),target)>(guiding?3:7)){
     followFix(point,target,previousAt);return;
    }
   }
   moveMarker(point,previousAt);
  }
  root.addEventListener('tabloh-gps-fix',event=>{
   if(!sharedLocation||doc.hidden||!map)return;
   const {fix,mapFix:approximate,phase,kmh}=event.detail||{};
   const latest=approximate||fix;
   if(latest){
    acceptFix({coords:{longitude:latest.lon,latitude:latest.lat,accuracy:latest.accuracy,approximatePermission:latest.approximatePermission,heading:latest.heading,speed:Number.isFinite(kmh)?kmh/3.6:null},timestamp:latest.timestamp},null,true);
    return;
   }
   if(phase==='recovering'){
    if(!isFresh()&&!freshMapFix())clearFix();
    return;
   }
   if(['stopped','denied','error','unavailable','unsupported','error-active'].includes(phase)){
    if(phase==='denied')navPermission='denied';
    if(phase!=='error-active'){sharedLocation=false;root.TablohGpsScreen?.releaseNavigation?.();}
    acceptFix(null,true,true);
   }
  });
  function clearFix(keepLast=true){
   root.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'navigation',kmh:null,timestamp:0}}));
   mapFix=null;position=null;positionAccuracy=null;positionSpeed=null;latestHeading=null;motionFix.reset();course?.reset();cancelMotion();compass?.stop();if(mapIsVisible())map.stop?.();compass?.update(null);paintVehicle(positionMarker,map,null);
   if(nativeMap)nativeMap.vehicle(keepLast?lastKnown:null,true);
   else if(keepLast&&positionMarker&&lastKnown){if(mapIsVisible()){markerPoint=lastKnown;positionMarker.setLatLng([lastKnown[1],lastKnown[0]]);}mapBox.classList?.add('tabloh-map-stale')}
   else{positionMarker?.remove();positionMarker=null;markerPoint=null;lastKnown=null;mapBox.classList?.remove('tabloh-map-stale')}
   if(guiding)waitForNavigationFix();else{start.disabled=true;refreshContinueOnline();}
  }
  async function releaseNavigationWatch(){
   locationGeneration++;const id=watch;watch=null;
   if(id!==null)root.navigator.geolocation.clearWatch(id);
  }
  async function stop(report=true){
   if(report)clearTripSession();
   cancelLocationWait();suspendedFollow=null;generation++;routeRequest?.abort();routeRequest=null;requesting=false;calculate.disabled=!destination;
   const stopping=releaseNavigationWatch();sharedLocation=false;root.TablohGpsScreen?.releaseNavigation?.();stopGuidance();clearFix();
   if(report){recenterPending=false;previewAfterFix=false;status.textContent=say('تم إيقاف الإرشاد؛ المسار المعروض للمعاينة.','Guidance stopped; displayed route is a preview.');}
   await stopping;
  }
  const navEntry=new URLSearchParams(root.location?.search||'');
  const storageEntry=doc.createElement('a');
  const navigationMode=navEntry.get('mode')==='autohome'||doc.body.dataset.runtime==='autohome'?'autohome':'drive';
  storageEntry.href='../content/index.html?view=storage&from='+navigationMode;
  storageEntry.className='tabloh-settings-privacy tabloh-offline-storage';
  storageEntry.textContent=say('إدارة المساحة والمحتويات الاختيارية','Storage and optional content');
  storageEntry.addEventListener('click',event=>{if(!safe()||guiding)event.preventDefault()});
  regions.append(storageEntry);
  if(navEntry.get('navigationSettings')==='1'){
   root.addEventListener('load',()=>{
    if(guiding||!safe())return;
    openSettings();
    if(settingsDialog.open&&navEntry.get('offlineMaps')==='1'){
     regions.open=true;
     settingsDialog.scrollTop=0;
     regionTitle.focus({preventScroll:true});
    }
   },{once:true});
  }
  const emergencyPlace=root.location?.search&&new URLSearchParams(root.location.search).get('nearby');
  if(['hospital','pharmacy','police','fuel'].includes(emergencyPlace)){
   root.addEventListener('load',()=>{
    openBigMap({detail:{nearby:emergencyPlace}});
   },{once:true});
  }
  const freshnessTimer=setInterval(()=>{
   if(latestTrialFix&&Date.now()-latestTrialFix.timestamp>FIX_AGE_MS){latestTrialFix=null;smallVector?.clearFix()}
   if(doc.hidden)return;
   if(mapFix&&!freshMapFix()){clearFix();if(!guiding&&!requesting&&retryAction!==previewRoute)status.textContent=lastLocationText();}
   else if(position&&!isFresh()){
    position=null;positionAccuracy=null;positionSpeed=null;
    if(guiding)waitForNavigationFix();else start.disabled=true;
   }
  },1000);
  root.addEventListener('pagehide',()=>{clearInterval(freshnessTimer);cancelMapFollow(true);resetNearby();cancelMotion();turnMarker.clear();compass?.destroy();compass=null;leafletMapEvents?.abort()});
  doc.addEventListener('visibilitychange',()=>{
   if(doc.hidden){
    cancelVoice();
    if(guiding)saveTripSession();
    if(locationDeadline!==null&&sharedLocation&&root.TablohGpsScreen?.isRequestingPermission?.()){
     clearTimeout(locationDeadline);locationDeadline=null;pausedForPermission=true;return;
    }
    resetNearby();cancelLocationWait();searchGeneration++;searchRequest?.abort();searchRequest=null;search.disabled=false;
    suspendedFollow=guiding||watch!==null||sharedLocation;
    generation++;routeRequest?.abort();routeRequest=null;requesting=false;calculate.disabled=!destination;offRoute=0;
    void releaseNavigationWatch();clearFix();
   }else{
    if(pausedForPermission){
     pausedForPermission=false;void requestLocation(false);return;
    }
    if(suspendedFollow&&enabled)void ensureLocation(false);
    suspendedFollow=null;
   }
  });root.addEventListener('pagehide',()=>{if(guiding)saveTripSession();keepNativeDownload=true;void stop(false)});
 }
 root.document?.addEventListener('DOMContentLoaded',()=>{
  const doc=root.document,query=new URLSearchParams(root.location?.search||'');
  if(doc.documentElement.hasAttribute('data-managed-cockpit-blocked'))return;
  if(doc.body.dataset.runtime!=='autohome'||query.get('navigationSettings')==='1'||
     ['hospital','pharmacy','police','fuel'].includes(query.get('nearby'))||!root.TablohSurfaceStartup){
   mountNavigation();return;
  }
  root.TablohSurfaceStartup.mountOnDemand({
   panel:doc.getElementById('navigationPanel'),
   events:['tabloh-open-navigation-map','tabloh-open-destination-search','tabloh-open-navigation-settings'],
   visibleCard:()=>{
    const card=doc.querySelector('#cockpit>.auto-stage>.auto-nav');
    return !!card?.getClientRects().length&&root.getComputedStyle(card).visibility!=='hidden';
   },
   watchAttributes:['data-home-grid-hidden','data-pro-home-layout','data-pro-home-mini-map','data-pro-map-visible','hidden'],
   start:()=>mountNavigation(true)
  });
 });
})(typeof globalThis!=='undefined'?globalThis:this);
