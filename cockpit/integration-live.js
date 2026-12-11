/* V3 live bridge: native Android only; preserve existing card geometry. */
(function(root){'use strict';
 const doc=root.document;
 let proxy=null;
 let started=false,starting=null,pending=null,cached=null,cacheAt=0,epoch=0,revision=0,listener=null,subscribing=null;
 function invalidate(){cached=null;cacheAt=0;revision++}
 async function subscribe(p){
  if(listener||subscribing||typeof p.addListener!=='function')return;
  subscribing=Promise.resolve().then(()=>p.addListener('mediaChanged',()=>{invalidate();if(!doc.hidden)root.dispatchEvent(new CustomEvent('tabloh-media-changed'))})).then(h=>{listener=h}).catch(()=>{}).finally(()=>{subscribing=null});
  await subscribing;
 }
 function plugin(){
  const c=root.Capacitor;if(!c?.isNativePlatform?.()||c.isPluginAvailable?.('TablohIntegration')!==true)return null;
  return c.Plugins?.TablohIntegration||(proxy||(typeof c.registerPlugin==='function'?(proxy=c.registerPlugin('TablohIntegration')):null));
 }
 const available=()=>!!plugin();
 async function ensure(){
  const p=plugin();if(!p||doc.hidden)throw Error('INTEGRATION_NOT_VISIBLE');
  if(!started){if(!starting){const mark=epoch;starting=p.startLive().then(()=>{if(mark!==epoch||doc.hidden)throw Error('INTEGRATION_NOT_VISIBLE');started=true}).finally(()=>{starting=null})}await starting}
  void subscribe(p);
  return p;
 }
 async function snapshot(fresh=false){
  if(doc.hidden)throw Error('INTEGRATION_NOT_VISIBLE');
  if(!fresh&&cached&&Date.now()-cacheAt<800)return cached;
  if(pending){if(!fresh)return pending;try{await pending}catch{}if(doc.hidden)throw Error('INTEGRATION_NOT_VISIBLE');if(pending)return snapshot(true)}
  const mark=epoch,rev=revision;
  pending=(async()=>{const p=await ensure(),value=await p.snapshot();if(mark!==epoch||doc.hidden)throw Error('STALE_SNAPSHOT');if(rev===revision){cached=value;cacheAt=Date.now()}return value})().finally(()=>{pending=null});
  return pending;
 }
 async function action(method,args){const p=await ensure();try{return await p[method](args)}finally{invalidate()}}
 function stop(){epoch++;started=false;invalidate();const p=plugin();if(p)void p.stopLive().catch(()=>{})}
 function pickNavigation(rows,preferred){
  const valid=(Array.isArray(rows)?rows:[]).filter(n=>n&&['com.google.android.apps.maps','com.waze'].includes(n.packageName)&&[n.title,n.text,n.subText,n.bigText].some(v=>typeof v==='string'&&v.trim()));
  return valid.find(n=>n.packageName===preferred)||valid.sort((a,b)=>(Number(b.postedAt)||0)-(Number(a.postedAt)||0))[0]||null;
 }
 function lines(n){return [...new Set([n?.title,n?.text,n?.subText,n?.bigText].filter(v=>typeof v==='string'&&v.trim()).map(v=>v.trim()))]}
 // No inferred manoeuvres: only render an arrow for an explicit known instruction.
 function turnCue(raw){
  const s=typeof raw==='string'?raw.trim().toLowerCase():'';
  if(/^(turn left\b|انعطف يسارًا|انعطف يسارا|اتجه يسارًا)/u.test(s))return '↰';
  if(/^(turn right\b|انعطف يمينًا|انعطف يمينا|اتجه يمينًا)/u.test(s))return '↱';
  if(/^(continue straight\b|go straight\b|استمر للأمام|واصل السير للأمام)/u.test(s))return '↑';
  return '';
 }
 if(typeof module==='object'&&module.exports)module.exports={pickNavigation,lines,turnCue};
 if(!doc)return;
 root.TablohIntegrationLive={available,snapshot,artwork:id=>action('artwork',{id}),control:args=>action('control',args)};
 function init(){
  if(!available()||!['drive','autohome'].includes(doc.body.dataset.runtime))return;
  const card=doc.querySelector('.auto-nav'),preview=card?.querySelector('.nav-compass'),legacy=doc.getElementById('navigationPanel');
  if(!preview||!legacy)return;
  const en=doc.documentElement.lang==='en',t=(ar,english)=>en?english:ar;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
  const button=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n};
  const svg=preview.querySelector('svg'),baseLabel=preview.dataset.preview;
  const overlay=el('div');overlay.className='integration-nav-live';overlay.hidden=true;
  const instruction=el('strong'),secondary=el('span'),providerText=el('small');providerText.className='cockpit-v4-provider';overlay.append(instruction,secondary,providerText);preview.append(overlay);
  let current=null,preferred='',busy=false,disposed=false,navEpoch=0,handoff=false;
  const safe=()=>doc.body.dataset.drivingSafety!=='active';
  function clear(){current=null;overlay.hidden=true;instruction.textContent='';secondary.textContent='';providerText.textContent='';if(svg)svg.style.visibility='';preview.dataset.preview=baseLabel||t('معاينة','Preview');preview.setAttribute('aria-label',doc.body.dataset.runtime==='drive'?t('كارت الخريطة','Map card'):t('فتح الخريطة الكبيرة','Open expanded map'))}
  function render(value){
   const n=value?.access===true&&value.navigationStatus==='candidate-notifications'?pickNavigation(value.navigation,preferred):null;
   if(!n){clear();return}
   current=n;const list=lines(n),cue=turnCue(list[0]);instruction.textContent=(cue?cue+' ':'')+list[0];secondary.textContent=list.slice(1).join(' · ');providerText.textContent=n.packageName==='com.waze'?'Waze':'Google Maps';overlay.hidden=false;
   if(svg)svg.style.visibility='hidden';preview.dataset.preview=n.packageName==='com.waze'?'Waze':'Google Maps';
   preview.setAttribute('aria-label',doc.body.dataset.runtime==='drive'?t('كارت الخريطة','Map card'):t('فتح الخريطة الكبيرة','Open expanded map')+' — '+list.join(' · '));
  }
  async function refresh(){
   if(disposed||doc.hidden||busy)return;busy=true;const mark=navEpoch;
   try{const data=await snapshot();if(mark===navEpoch&&!disposed&&!doc.hidden)render(data)}catch{if(mark===navEpoch)clear()}finally{busy=false}
  }
  const mapSettings=doc.getElementById('navMapSettings'),externalOptions=doc.getElementById('navExternalOptions')||mapSettings;
  const waze=doc.getElementById('navWaze'),wazeWeb=doc.getElementById('navWazeWeb');
  const dest=doc.getElementById('navDestination'),externalStatus=doc.getElementById('navExternalStatus');
  function openLegacy(){
   if(!safe())return;
   doc.querySelectorAll('.automotive > details[open]').forEach(p=>{if(p!==legacy)p.open=false});
   legacy.open=true;dest?.focus();
  }
  if(mapSettings){
   const feedback=el('span');feedback.setAttribute('role','status');
   externalOptions.append(button(t('إذن عرض تعليمات التطبيقات الخارجية','Permission to show external directions'),()=>{
    if(!safe())return;
    void action('permissionSettings',{}).catch(()=>{feedback.textContent=t('تعذر فتح إعدادات Android.','Android settings could not be opened.')});
   }),feedback);
  }
  waze?.addEventListener('click',async event=>{
   event.preventDefault();
   if(!safe()||doc.hidden||handoff)return;
   const destination=root.TablohNavigation?.destinationText(dest?.value)||'';
   const url=root.TablohNavigation?.buildWazeUrl(destination);
   if(!url){externalStatus.textContent=t('اكتب اسم وجهة أو إحداثيات صحيحة.','Enter a place name or valid coordinates.');return}
   const value=dest.value;
   handoff=true;wazeWeb.hidden=true;externalStatus.textContent='';
   try{await action('navigate',{provider:'waze',destination});preferred='com.waze'}
   catch(e){
    if(dest.value!==value)return;
    const error=e?.code||e?.message;
    if(error==='INVALID_DESTINATION'){
     externalStatus.textContent=t('الوجهة غير صالحة. اختار اسم مكان أو إحداثيات صحيحة.','Invalid destination. Choose a place name or valid coordinates.');return;
    }
    if(error==='NAVIGATION_APP_UNAVAILABLE'){
     externalStatus.textContent=t('Android ما قدرش يفتح تطبيق Waze. جرّب الرابط أو اختار تطبيق تاني.','Android could not open Waze. Try the link or use another app.');
    }else externalStatus.textContent=t('تعذر إرسال الوجهة لـ Waze. جرّب فتح الرابط.','Could not send the destination to Waze. Try the link.');
    wazeWeb.href=url;wazeWeb.hidden=false;
   }finally{handoff=false}
  });
  doc.addEventListener('click',event=>{
   // This legacy handler runs in capture: leave dedicated card controls to their own handlers.
   const target=event.target?.closest?.('.auto-nav .nav-compass,.auto-nav .navigation-tools button,[data-auto-action="navigation"]');
   if(!target||(doc.body.dataset.runtime==='drive'&&target===preview)||target.matches('[data-nav-settings],[data-choose-destination],[data-nav-expand-map],[data-nav-live-toggle]')||target.closest('#navigationPanel')||event.target.closest('.parked-video-entry,.parked-video-panel,.drive-next-turn-dismiss')||event.target.closest('.cockpit-v4-map,.cockpit-v4-map-control'))return;
   event.preventDefault();event.stopImmediatePropagation();
   if(!safe())return;
   if(target===preview&&legacy.querySelector('.tabloh-map')){
    doc.dispatchEvent(new Event('tabloh-open-navigation-map'));return;
   }
   openLegacy();
  },true);
  const timer=root.setInterval(refresh,1500);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){navEpoch++;clear();stop()}else void refresh()});
  root.addEventListener('pagehide',()=>{disposed=true;navEpoch++;root.clearInterval(timer);clear();stop();if(listener){void listener.remove().catch(()=>{});listener=null}else if(subscribing)void subscribing.then(()=>{if(listener){void listener.remove().catch(()=>{});listener=null}})},{once:true});
  void refresh();
 }
 doc.addEventListener('tabloh-cockpit-ready',()=>queueMicrotask(init),{once:true});
})(typeof globalThis!=='undefined'?globalThis:this);
