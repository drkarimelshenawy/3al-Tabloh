/* Tabloh Radio: explicit, user-supplied direct HTTPS streams. No catalogue or recorder. */
(function(root){'use strict';
 const KEY='3al-tabloh:radio:v1',MAX=24;
 const GENRES=Object.freeze({music:['موسيقى','Music'],news:['أخبار','News'],quran:['قرآن','Quran'],talk:['حوار','Talk'],other:['أخرى','Other']});
 const LANGUAGES=Object.freeze({ar:['عربي','Arabic'],en:['إنجليزي','English'],other:['لغة أخرى','Other language']});
 const clean=(v,max)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,max):'';
 function station(name,address){
  const label=clean(name,70);
  if(typeof address!=='string'||address.length>1024||/[\u0000-\u0020\u007f\\]/.test(address.trim())||!/^https:\/\//i.test(address.trim()))return null;
  try{
   const url=new URL(address.trim()), host=url.hostname.toLowerCase();
   // First pass accepts only public-style domain URLs, with no credentials, tokens or custom port.
   if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash||
     !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(host)||
     /\.(?:localhost|local|internal|invalid|test|example|onion|lan|home)$/i.test(host))return null;
   return {name:label||host,url:url.href};
  }catch{return null}
 }
 const allowed=(set,value)=>typeof value==='string'&&Object.hasOwn(set,value)?value:'';
 function categorized(name,url,meta={}){
  const valid=station(name,url);
  if(!valid)return null;
  const country=clean(meta?.country,48);
  const genre=allowed(GENRES,meta?.genre),language=allowed(LANGUAGES,meta?.language);
  if(country)valid.country=country;
  if(genre)valid.genre=genre;
  if(language)valid.language=language;
  return valid;
 }
 const searchText=value=>clean(value,240).normalize('NFKD').toLowerCase()
  .replace(/\p{M}|\u0640/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي');
 function filterStations(raw,{query='',genre='',language=''}={}){
  const {last,favorites}=normalize(raw);
  const entries=last?[last,...favorites.filter(f=>f.url!==last.url)]:favorites;
  const words=searchText(query).split(/\s+/).filter(Boolean).slice(0,8);
  return entries.filter(item=>{
   if(genre&&item.genre!==genre||language&&item.language!==language)return false;
   const haystack=searchText([item.name,item.country,...(GENRES[item.genre]||[]),...(LANGUAGES[item.language]||[])].join(' '));
   return words.every(word=>haystack.includes(word));
  });
 }
 function normalize(raw){
  const favorites=[];
  for(const item of Array.isArray(raw?.favorites)?raw.favorites.slice(0,MAX*4):[]){
   const valid=categorized(item?.name,item?.url,item);
   if(valid&&!favorites.some(x=>x.url===valid.url))favorites.push(valid);
   if(favorites.length===MAX)break;
  }
  return {favorites,last:categorized(raw?.last?.name,raw?.last?.url,raw?.last)};
 }
 function read(store){
  try{return normalize(JSON.parse(store?.getItem(KEY)||'null'))}catch{return normalize(null)}
 }
 function write(store,value){
  const data=normalize(value);
  try{store?.setItem(KEY,JSON.stringify(data));return Boolean(store)}catch{return false}
 }
 const api={KEY,MAX,GENRES,LANGUAGES,station,categorized,normalize,filterStations,read,write};
 if(typeof module==='object'&&module.exports){module.exports=api;return}
 root.TablohRadio=api;
 const doc=root.document;
 if(!doc)return;
 doc.addEventListener('DOMContentLoaded',()=>{
  const host=doc.getElementById('media-radio'),player=doc.getElementById('mediaPlayer');
  if(!host||!player)return;
  const s=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
  const button=(ar,en)=>{const n=el('button',s(ar,en));n.type='button';n.className='obd-button obd-quiet';return n};
  const note=el('p',s('راديو إنترنت، مش FM. اختار رابط بث HTTPS مباشر ومسموح لك تستخدمه. الاتصال بيكون بمزوّد المحطة عند التشغيل.','Internet radio, not FM. Use a direct HTTPS audio stream you have permission to use. Playback connects to the station provider.'));
  const hostName=el('input'),address=el('input'),presets=el('select'),state=el('p'),row=el('div');
  hostName.maxLength=70;address.type='url';address.maxLength=1024;address.placeholder='https://station.example.com/stream';
  hostName.setAttribute('aria-label',s('اسم المحطة','Station name'));
  address.setAttribute('aria-label',s('رابط البث المباشر','Direct audio URL'));
  presets.setAttribute('aria-label',s('المحطات المحفوظة','Saved stations'));state.setAttribute('role','status');state.id='media-radio-status';
  const load=button('اختار المحطة','Load station'),play=button('تشغيل / إيقاف مؤقت','Play / pause'),stop=button('أوقف البث','Stop stream'),fav=button('أضف للمفضلة','Add favourite'),remove=button('احذف من المفضلة','Remove favourite');
  const parked=()=>!doc.hidden&&doc.body.dataset.drivingSafety!=='active';
  const isRadio=()=>player.dataset.kind==='radio';
  let busy=false,listed=new Map();
  const chooser=el('div'),stationFields=el('div'),search=el('input'),country=el('input');
  search.type='search';search.maxLength=96;
  search.setAttribute('aria-label',s('بحث في المحطات المحفوظة','Search saved stations'));
  search.placeholder=s('ابحث بالاسم أو البلد','Search by name or country');
  country.maxLength=48;country.setAttribute('aria-label',s('البلد (اختياري)','Country (optional)'));
  country.placeholder=s('البلد (اختياري)','Country (optional)');
  function selectOptions(values,ar,en){
   const select=el('select');select.setAttribute('aria-label',s(ar,en));
   const empty=el('option',s(ar,en));empty.value='';select.append(empty);
   for(const [value,labels] of Object.entries(values)){const option=el('option',s(...labels));option.value=value;select.append(option)}
   return select;
  }
  const genre=selectOptions(GENRES,'نوع المحطة (اختياري)','Station category (optional)');
  const language=selectOptions(LANGUAGES,'لغة المحطة (اختياري)','Station language (optional)');
  const genreFilter=selectOptions(GENRES,'كل الأنواع','All categories');
  const languageFilter=selectOptions(LANGUAGES,'كل اللغات','All languages');
  const count=el('p');count.setAttribute('role','status');
  chooser.append(search,genreFilter,languageFilter,count);
  stationFields.append(country,genre,language);
  const say=text=>{state.textContent=text};
  function form(value){hostName.value=value?.name||'';address.value=value?.url||'';country.value=value?.country||'';genre.value=value?.genre||'';language.value=value?.language||''}
  function list(){
   const saved=read(root.localStorage);
   const entries=filterStations(saved,{query:search.value,genre:genreFilter.value,language:languageFilter.value});
   const temp=el('option',s('المفضلة وآخر محطة','Favourites and last station'));temp.value='';
   presets.replaceChildren(temp);
   listed=new Map(entries.map(item=>[item.url,item]));
   for(const item of entries){
    const opt=el('option',item.country?item.name+' · '+item.country:item.name);
    opt.value=item.url;presets.append(opt);
   }
   count.textContent=entries.length?s(entries.length+' محطة',entries.length+' saved stations'):s('مفيش محطات مطابقة.','No matching saved stations.');
  }
  function sync(){
   for(const c of [hostName,address,presets,load,fav,remove,search,genreFilter,languageFilter,country,genre,language])c.disabled=!parked()||busy;
   play.disabled=!isRadio()||doc.hidden||busy;
   stop.disabled=!isRadio()||doc.hidden||busy;
  }
  function chosen(){
   const entry=categorized(hostName.value,address.value,{country:country.value,genre:genre.value,language:language.value});
   if(!entry)say(s('اكتب رابط HTTPS مباشر من غير بيانات دخول أو رموز في الرابط.','Enter a direct HTTPS link without logins or URL tokens.'));
   return entry;
  }
  presets.addEventListener('change',()=>{if(parked()&&listed.has(presets.value))form(listed.get(presets.value))});
  search.addEventListener('input',()=>{if(parked())list()});
  for(const filter of [genreFilter,languageFilter])filter.addEventListener('change',()=>{if(parked())list()});
  load.addEventListener('click',async()=>{
   if(!parked()||busy)return;
   const entry=chosen();if(!entry)return;
   busy=true;sync();
   try{
    const native=root.TablohNativeLocal;
    if(native?.read()?.loaded){
     await native.command('stop');
     if(native.read().loaded)throw Error('NATIVE_QUEUE_ACTIVE');
    }
    if(!parked())return;
    if(!root.TablohLocalMedia?.setRadio?.(entry))throw Error('RADIO_UNAVAILABLE');
    const saved=read(root.localStorage);saved.last=entry;write(root.localStorage,saved);list();
    say(s('المحطة جاهزة. اضغط تشغيل عشان تتصل بالبث.','Station ready. Press Play to connect.'));
   }catch{say(s('ماكنّاش قادرين نجهّز المحطة.','Could not load this station.'))}
   finally{busy=false;sync()}
  });
  play.addEventListener('click',()=>{
   if(!isRadio()||doc.hidden)return;
   if(!player.paused){player.pause();return}
   if(player.error)player.load(); // Explicit retry; no automatic reconnect.
   void player.play().catch(()=>{if(isRadio())say(s('البث ما اشتغلش. جرّب تاني أو غيّر الرابط.','Stream unavailable. Retry or choose a different URL.'))});
  });
  stop.addEventListener('click',()=>{if(isRadio())root.TablohLocalMedia.clearRadio();say(s('البث اتوقف.','Stream stopped.'));sync()});
  function toggle(add){
   if(!parked())return;
   const entry=chosen();if(!entry)return;
   const saved=read(root.localStorage);
   saved.favorites=saved.favorites.filter(st=>st.url!==entry.url);
   if(add){saved.favorites.unshift(entry);if(saved.last?.url===entry.url)saved.last=entry}
   if(write(root.localStorage,saved)){list();say(add?s('اتحفظت في المفضلة.','Added to favourites.'):s('اتشالت من المفضلة.','Removed from favourites.'))}
   else say(s('الحفظ المحلي غير متاح.','Local storage is unavailable.'));
  }
  fav.onclick=()=>toggle(true);remove.onclick=()=>toggle(false);
  for(const [name,ar,en] of [['playing','البث شغّال.','Live audio playing.'],['waiting','جارٍ تحميل البث…','Buffering…'],['stalled','البث متأخر…','Stream stalled…'],['pause','البث متوقف مؤقتًا.','Stream paused.'],['error','تعذّر تشغيل الرابط.','Could not play this stream.'],['ended','البث انتهى.','Stream ended.']]){
   player.addEventListener(name,()=>{if(isRadio())say(s(ar,en))});
  }
  root.addEventListener('tabloh-radio-source',sync);
  root.addEventListener('tabloh-media-deleted',()=>{root.TablohLocalMedia?.clearRadio?.();form(null);list();sync()});
  doc.addEventListener('visibilitychange',sync);
  if(root.MutationObserver)new root.MutationObserver(sync).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  row.append(load,play,stop,fav,remove);host.append(note,chooser,presets,hostName,address,stationFields,row,state);
  list();form(read(root.localStorage).last);sync(); // Restore the form, never fetch or autoplay.
 });
})(typeof globalThis!=='undefined'?globalThis:this);
