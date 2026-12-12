/* Tabloh Radio: explicit, user-supplied direct HTTPS streams. No catalogue or recorder. */
(function(root){'use strict';
 const KEY='3al-tabloh:radio:v1',MAX=24;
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
 function normalize(raw){
  const favorites=[];
  for(const item of Array.isArray(raw?.favorites)?raw.favorites.slice(0,MAX*4):[]){
   const valid=station(item?.name,item?.url);
   if(valid&&!favorites.some(x=>x.url===valid.url))favorites.push(valid);
   if(favorites.length===MAX)break;
  }
  return {favorites,last:station(raw?.last?.name,raw?.last?.url)};
 }
 function read(store){
  try{return normalize(JSON.parse(store?.getItem(KEY)||'null'))}catch{return normalize(null)}
 }
 function write(store,value){
  const data=normalize(value);
  try{store?.setItem(KEY,JSON.stringify(data));return Boolean(store)}catch{return false}
 }
 const api={KEY,MAX,station,normalize,read,write};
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
  let busy=false;
  const say=text=>{state.textContent=text};
  function form(value){hostName.value=value?.name||'';address.value=value?.url||''}
  function list(){
   const {last,favorites}=read(root.localStorage);
   const temp=el('option',s('المفضلة وآخر محطة','Favourites and last station'));temp.value='';
   presets.replaceChildren(temp);
   const entries=last?[last,...favorites.filter(f=>f.url!==last.url)]:favorites;
   for(const item of entries){const opt=el('option',item.name);opt.value=item.url;opt.dataset.label=item.name;presets.append(opt)}
  }
  function sync(){
   for(const c of [hostName,address,presets,load,fav,remove])c.disabled=!parked()||busy;
   play.disabled=!isRadio()||doc.hidden||busy;
   stop.disabled=!isRadio()||doc.hidden||busy;
  }
  function chosen(){
   const entry=station(hostName.value,address.value);
   if(!entry)say(s('اكتب رابط HTTPS مباشر من غير بيانات دخول أو رموز في الرابط.','Enter a direct HTTPS link without logins or URL tokens.'));
   return entry;
  }
  presets.addEventListener('change',()=>{if(parked()&&presets.value)form({name:presets.selectedOptions[0].dataset.label,url:presets.value})});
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
   if(add)saved.favorites.unshift(entry);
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
  row.append(load,play,stop,fav,remove);host.append(note,presets,hostName,address,row,state);
  list();form(read(root.localStorage).last);sync(); // Restore the form, never fetch or autoplay.
 });
})(typeof globalThis!=='undefined'?globalThis:this);
