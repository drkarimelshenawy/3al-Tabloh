/* Tabloh Radio: explicit, user-supplied direct HTTPS streams. No catalogue or recorder. */
(function(root){'use strict';
 const KEY='3al-tabloh:radio:v1',MAX=24,WAIT_MS=12000;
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
 function mountWidget(tile){
  const doc=tile.ownerDocument;
  const s=(ar,en)=>doc.documentElement.lang==='en'?en:ar;
  const el=(tag,className)=>{const node=doc.createElement(tag);node.className=className;return node;};
  tile.classList.add('board-radio-widget');
  tile.setAttribute('aria-label',s('راديو الإنترنت','Internet radio'));
  const copy=el('div','board-radio-copy'),title=el('strong','board-radio-title'),details=el('small','board-radio-status');
  title.dir='auto';copy.append(title,details);
  const controls=el('div','board-radio-controls');
  const paths={
   previous:'M6 6v12m12-12-9 6 9 6Z',next:'m6 6 9 6-9 6Zm12 0v12',
   play:'m9 5 11 7-11 7Z',pause:'M9 6v12m6-12v12',stations:'M4 10h16v10H4zM4 10l14-6M7 15h2m5 0h3',
   retry:'M19 8a8 8 0 1 0 1 7m-1-11v4h-4'
  };
  function makeButton(action,label,run){
   const button=el('button','board-radio-control');button.type='button';button.dataset.radioAction=action;
   button.setAttribute('aria-label',label);button.title=label;button.onclick=()=>run?.(root.TablohRadio?.board);
   const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',paths[action]||paths.stations);
   svg.append(path);button.append(svg);return {button,path};
  }
  const previous=makeButton('previous',s('المحطة السابقة','Previous station'),b=>b?.step(-1));
  const primary=makeButton('play',s('تشغيل الراديو','Play radio'),b=>{if(b?.read().hasStation)b.toggle();else b?.open();});
  const next=makeButton('next',s('المحطة التالية','Next station'),b=>b?.step(1));
  const stations=makeButton('stations',s('اختيار المحطات','Choose stations'),b=>b?.open());
  controls.append(previous.button,primary.button,next.button,stations.button);tile.replaceChildren(copy,controls);
  function sync(){
   const state=root.TablohRadio?.board?.read();
   const label=state?.station||s('اختار محطة','Choose a station');
   if(title.textContent!==label)title.textContent=label;
   title.title=label;
   const phases={playing:s('بث مباشر','Live'),connecting:s('جارٍ الاتصال…','Connecting…'),buffering:s('جارٍ التحميل…','Buffering…'),failed:s('البث مش متاح','Stream unavailable'),paused:s('متوقف مؤقتًا','Paused')};
   const status=state?.online===false?s('الإنترنت مش متاح','Offline'):(phases[state?.phase]||s('راديو الإنترنت','Internet radio'));
   if(details.textContent!==status)details.textContent=status;
   const action=!state?.hasStation?'stations':state.playing?'pause':state.phase==='failed'?'retry':'play';
   const actionText={stations:s('اختيار محطة','Choose a station'),pause:s('إيقاف مؤقت للراديو','Pause radio'),play:s('تشغيل الراديو','Play radio'),retry:s('إعادة اتصال الراديو','Retry radio')};
   const labelForAction=actionText[action];
   if(primary.path.getAttribute('d')!==paths[action])primary.path.setAttribute('d',paths[action]);
   if(primary.button.getAttribute('aria-label')!==labelForAction){primary.button.setAttribute('aria-label',labelForAction);primary.button.title=labelForAction;}
   primary.button.disabled=!(state?.hasStation?state.canToggle:state?.canManage);
   previous.button.disabled=next.button.disabled=!state?.canStep;
   stations.button.disabled=!state?.canManage;
   tile.toggleAttribute('data-radio-has-station',!!state?.hasStation);
  }
  const announce=()=>root.queueMicrotask(()=>root.dispatchEvent(new root.Event('tabloh-radio-widget-presence')));
  root.addEventListener('tabloh-radio-state',sync);sync();announce();
  return ()=>{root.removeEventListener('tabloh-radio-state',sync);tile.replaceChildren();tile.classList.remove('board-radio-widget');announce();};
 }
 const api={KEY,MAX,WAIT_MS,GENRES,LANGUAGES,station,categorized,normalize,filterStations,read,write,mountWidget};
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
  const online=()=>root.navigator?.onLine!==false;
  const parked=()=>!doc.hidden&&doc.body.dataset.drivingSafety!=='active';
  const isRadio=()=>player.dataset.kind==='radio';
  let busy=false,listed=new Map(),streamState='idle',streamEpoch=0,timeout=null;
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
   play.disabled=!isRadio()||doc.hidden||busy||!online();
   stop.disabled=!isRadio()||doc.hidden||busy;
   play.textContent=streamState==='failed'?s('جرّب اتصال تاني','Retry stream'):s('تشغيل / إيقاف مؤقت','Play / pause');
   if(typeof root.Event==='function')root.dispatchEvent(new root.Event('tabloh-radio-state'));
  }
  function chosen(){
   const entry=categorized(hostName.value,address.value,{country:country.value,genre:genre.value,language:language.value});
   if(!entry)say(s('اكتب رابط HTTPS مباشر من غير بيانات دخول أو رموز في الرابط.','Enter a direct HTTPS link without logins or URL tokens.'));
   return entry;
  }
  presets.addEventListener('change',()=>{if(parked()&&listed.has(presets.value))form(listed.get(presets.value))});
  search.addEventListener('input',()=>{if(parked())list()});
  for(const filter of [genreFilter,languageFilter])filter.addEventListener('change',()=>{if(parked())list()});
  async function loadStation(entry,shouldPlay=false){
   if(!entry||!parked()||busy||(shouldPlay&&!online()))return false;
   busy=true;sync();
   try{
    const native=root.TablohNativeLocal;
    if(native?.read()?.loaded){
     await native.command('stop');
     if(native.read().loaded)throw Error('NATIVE_QUEUE_ACTIVE');
    }
    if(!parked()||(shouldPlay&&(!online()||doc.body.dataset.themeBoardEditing)))return false;
    if(!root.TablohLocalMedia?.setRadio?.(entry))throw Error('RADIO_UNAVAILABLE');
    const saved=read(root.localStorage);saved.last=entry;write(root.localStorage,saved);list();
    say(s('المحطة جاهزة. اضغط تشغيل عشان تتصل بالبث.','Station ready. Press Play to connect.'));
   }catch{say(s('ماكنّاش قادرين نجهّز المحطة.','Could not load this station.'));return false;}
   finally{busy=false;sync()}
   if(shouldPlay&&parked()&&!doc.body.dataset.themeBoardEditing)togglePlayback();
   return true;
  }
  load.addEventListener('click',()=>{if(parked()&&!busy)void loadStation(chosen());});
  function endWait(){
   if(timeout!==null){root.clearTimeout(timeout);timeout=null}
  }
  function failStream(message){
   endWait();streamEpoch++;streamState='failed';
   if(!player.paused)player.pause();
   say(message);sync();
  }
  function guardWait(phase,ar,en){
   if(!isRadio())return;
   streamState=phase;say(s(ar,en));sync();
   if(timeout!==null)return; // Repeated waiting/stalled signals do not extend the deadline.
   const epoch=streamEpoch;
   timeout=root.setTimeout(()=>{
    timeout=null;
    if(epoch!==streamEpoch||!isRadio()||!['connecting','buffering'].includes(streamState))return;
    failStream(s('البث اتأخر. اضغط جرّب اتصال تاني لو تحب.','Stream timed out. Retry to reconnect.'));
   },WAIT_MS);
  }
  function togglePlayback(){
   if(!isRadio()||doc.hidden||busy||!online())return;
   if(!player.paused){player.pause();return}
   const retry=streamState==='failed'||!!player.error;
   streamEpoch++;endWait();
   if(retry)player.load(); // New connection only follows an explicit Play/Retry.
   guardWait('connecting','جارٍ الاتصال بالبث…','Connecting to stream…');
   const epoch=streamEpoch;
   const failed=()=>{
    if(epoch===streamEpoch&&isRadio())failStream(s('البث ما اشتغلش. جرّب تاني أو غيّر الرابط.','Stream unavailable. Retry or choose a different URL.'));
   };
   try{void player.play().catch(failed)}catch{failed()}
  }
  play.addEventListener('click',togglePlayback);
  stop.addEventListener('click',()=>{if(isRadio())root.TablohLocalMedia.clearRadio();say(s('البث اتوقف.','Stream stopped.'));sync()});
  function toggle(add){
   if(!parked())return;
   const entry=chosen();if(!entry)return;
   const saved=read(root.localStorage);
   saved.favorites=saved.favorites.filter(st=>st.url!==entry.url);
   if(add){saved.favorites.unshift(entry);if(saved.last?.url===entry.url)saved.last=entry}
   if(write(root.localStorage,saved)){list();say(add?s('اتحفظت في المفضلة.','Added to favourites.'):s('اتشالت من المفضلة.','Removed from favourites.'));sync();}
   else say(s('الحفظ المحلي غير متاح.','Local storage is unavailable.'));
  }
  fav.onclick=()=>toggle(true);remove.onclick=()=>toggle(false);
  player.addEventListener('play',()=>{
   if(isRadio()&&!player.paused&&streamState!=='playing'&&streamState!=='connecting')guardWait('connecting','جارٍ الاتصال بالبث…','Connecting to stream…');
  });
  player.addEventListener('playing',()=>{
   if(!isRadio()||player.paused)return;
   endWait();streamState='playing';say(s('البث شغّال.','Live audio playing.'));sync();
  });
  for(const name of ['waiting','stalled'])player.addEventListener(name,()=>{
   if(name==='stalled'&&player.readyState>=3)return; // Still enough queued audio to play.
   if(isRadio()&&!player.paused&&streamState!=='failed')guardWait('buffering','جارٍ تحميل البث…','Buffering…');
  });
  player.addEventListener('pause',()=>{
   if(!isRadio()||!player.paused||streamState==='failed')return;
   endWait();streamEpoch++;streamState='paused';say(s('البث متوقف مؤقتًا.','Stream paused.'));sync();
  });
  player.addEventListener('error',()=>{
   if(isRadio()&&player.error)failStream(s('تعذّر تشغيل الرابط.','Could not play this stream.'));
  });
  player.addEventListener('ended',()=>{
   if(isRadio()&&player.ended){endWait();streamEpoch++;streamState='paused';say(s('البث انتهى.','Stream ended.'));sync()}
  });
  root.addEventListener('tabloh-radio-source',()=>{
   endWait();streamEpoch++;streamState=isRadio()?'ready':'idle';sync();
  });
  root.addEventListener('offline',()=>{
   if(isRadio()&&(!player.paused||['connecting','buffering','playing'].includes(streamState)))
    failStream(s('الاتصال بالإنترنت انقطع. هنستنى اختيارك بعد رجوعه.','Internet connection lost. Retry manually when it returns.'));
   sync();
  });
  root.addEventListener('online',()=>{
   if(isRadio()&&streamState==='failed')say(s('الاتصال رجع. اضغط جرّب اتصال تاني.','Connection returned. Press Retry to reconnect.'));
   sync(); // Never restart playback automatically.
  });
  root.addEventListener('pagehide',()=>{endWait();streamEpoch++});
  root.addEventListener('tabloh-media-deleted',()=>{root.TablohLocalMedia?.clearRadio?.();form(null);list();sync()});
  doc.addEventListener('visibilitychange',sync);
  if(root.MutationObserver)new root.MutationObserver(sync).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety','data-theme-board-editing']});
  const rights=el('p',s('مفيش محطات جاهزة مضافة لحد ما يتم اعتماد حق استخدامها داخل التطبيق.','No bundled stations until in-app playback rights are confirmed.'));
  row.append(load,play,stop,fav,remove);host.append(note,chooser,presets,hostName,address,stationFields,row,state,rights);
  // Expose state + genuine user actions to the board. A widget has no player,
  // no retry timer, and never opens a connection simply because it appeared.
  const editing=()=>Boolean(doc.body.dataset.themeBoardEditing);
  const widgetBlocked=()=>doc.hidden||editing()||busy;
  function widgetRead(){
   const saved=read(root.localStorage),favorites=filterStations(saved);
   const active=isRadio();
   const selected=active?favorites.find(item=>item.url===player.getAttribute('src')):saved.last||favorites[0];
   const moving=!parked(),connected=online(),blocked=widgetBlocked(),canManage=!blocked&&!moving;
   return {active,playing:active&&!player.paused,busy,station:selected?.name||(active?player.dataset.name:''),phase:active?streamState:'idle',
    online:connected,canManage,canStep:canManage&&connected&&favorites.length>1,
    canToggle:!blocked&&connected&&(active||(!moving&&!!selected)),hasStation:active||!!selected};
  }
  function openStations(){
   if(!widgetRead().canManage)return;
   const outer=doc.getElementById('localMediaPanel'),panel=doc.getElementById('media-radio-panel');
   if(outer&&panel){panel.open=true;outer.open=true;root.requestAnimationFrame(()=>{if(outer.open&&panel.open&&parked())search.focus({preventScroll:true});});}
  }
  api.board=Object.freeze({read:widgetRead,open:openStations,toggle(){
   const state=widgetRead();
   if(!state.canToggle)return;
   if(state.active)togglePlayback();
   else{
    const saved=read(root.localStorage),entry=saved.last||saved.favorites[0];
    if(entry){form(entry);void loadStation(entry,true);}
   }
  },step(direction){
   if(!widgetRead().canStep||![-1,1].includes(direction))return;
   const saved=read(root.localStorage);
   const entries=[...saved.favorites,...(saved.last&&!saved.favorites.some(item=>item.url===saved.last.url)?[saved.last]:[])];
   const selected=isRadio()?player.getAttribute('src'):saved.last?.url||entries[0]?.url;
   const index=entries.findIndex(item=>item.url===selected);
   const entry=entries[(index+direction+entries.length)%entries.length];
   if(entry){form(entry);void loadStation(entry,true);}
  }});
  list();form(read(root.localStorage).last);sync(); // Restore the form, never fetch or autoplay.
 });
})(typeof globalThis!=='undefined'?globalThis:this);
