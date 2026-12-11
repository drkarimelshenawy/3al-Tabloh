/* Layout-only enhancement: reuses the live AutoHome nodes and their services. */
(function(root){
 'use strict';
 const KEY='3al-tabloh:autohome:pro-layout:v1';
 const specs=Object.freeze({
  original:['الواجهة الحالية','Original interface','نفس الشاشة وإعداداتك الحالية.','Your existing screen and settings.'],
  classic:['أوتوموتيف كلاسيك','Automotive Classic','الساعة والمركبة والوسائط أولًا.','Clock, vehicle and media come first.'],
  smart:['لوحة ذكية','Smart Dashboard','واجهة متوازنة مع اختيارات الكروت الحالية.','A balanced screen for your existing card choices.'],
  apps:['مشغّل التطبيقات','App Launcher','المفضلة في الواجهة ودرج التطبيقات على بُعد ضغطة.','Favorites up front and the app drawer one tap away.'],
  minimal:['واجهة بسيطة','Minimal Home','ساعة كبيرة ومفضلة ووسائط من غير زحمة.','A large clock, favorites and uncluttered media.']
 });
 const normalize=id=>Object.hasOwn(specs,id)?id:'original';
 const canEdit=({unsafe=false,active=false,speed=null}={})=>!unsafe&&!(Number.isFinite(speed)&&speed>=1)&&(!active||(Number.isFinite(speed)&&speed>=0&&speed<1));
 if(typeof module!=='undefined'&&module.exports){module.exports={KEY,specs,normalize,canEdit};return}
 const doc=root.document;
 function init(){
  const body=doc.body,stage=doc.querySelector('#cockpit > .auto-stage');
  if(!stage||body.dataset.runtime!=='autohome'||stage.dataset.proHomeReady)return;
  const settings=doc.querySelector('#driveLauncherPanel .config-inside');
  if(!settings||!stage.querySelector('.precision-home-clock'))return;
  stage.dataset.proHomeReady='true';
  const t=(ar,en)=>doc.documentElement.lang.startsWith('ar')?ar:en;
  const make=(tag,cls,label)=>{const el=doc.createElement(tag);el.className=cls;if(label)el.textContent=label;return el};
  const btn=(label,cls='')=>{const b=make('button',cls,label);b.type='button';return b};
  let saved='original',draft=null,navActive=false,tripActive=false,kmh=null,at=0;
  try{saved=normalize(root.localStorage.getItem(KEY));}catch{}
  function safe(){return canEdit({unsafe:doc.hidden||body.dataset.drivingSafety==='active',active:navActive||tripActive,speed:Date.now()-at<=5000?kmh:null})}
  const entry=btn(t('تصميم الشاشة الرئيسية','Home layout'),'pro-home-entry');
  settings.prepend(entry);
  const panel=make('dialog','pro-home-dialog precision-action-dialog');
  const heading=make('h2','',t('تصميم الشاشة الرئيسية','Home layout'));heading.id='proHomeHeading';panel.setAttribute('aria-labelledby',heading.id);
  const row=make('header','cockpit-dialog-heading');row.append(heading);
  const close=btn(t('إغلاق','Close'),'precision-action-close');row.append(close);panel.append(row);close.onclick=()=>panel.close();
  const options=make('div','pro-home-options');panel.append(options);doc.body.append(panel);
  const toolbar=make('aside','pro-home-preview-bar');toolbar.setAttribute('aria-label',t('معاينة التصميم','Layout preview'));toolbar.hidden=true;
  const badge=make('strong','','');badge.setAttribute('role','status');
  const save=btn(t('اعتماد','Apply'));const cancel=btn(t('رجوع','Cancel'));toolbar.append(badge,save,cancel);body.append(toolbar);
  const launch=btn(t('كل التطبيقات','All apps'),'pro-home-open-apps');launch.hidden=true;
  launch.onclick=()=>doc.querySelector('.precision-sidebar [data-auto-action="apps"]')?.click();
  const launcherIntro=make('section','pro-home-launcher-intro auto-surface');launcherIntro.hidden=true;
  launcherIntro.append(make('strong','',t('التطبيقات','Apps')),make('p','',t('افتح تطبيقات جهازك أو ثبّت مفضلاتك للوصول السريع.','Open installed apps, or pin your favorites for quicker access.')));stage.append(launcherIntro);
  stage.append(launch);
  const mapButton=btn(t('عرض الخريطة','Open map'),'pro-home-open-map');mapButton.hidden=true;
  mapButton.onclick=()=>doc.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{trigger:mapButton}}));
  stage.append(mapButton);
  const status=make('p','pro-home-feedback');status.setAttribute('role','status');settings.prepend(status);
  function apply(id){
   if(id==='original')delete body.dataset.proHomeLayout;else body.dataset.proHomeLayout=id;
   launch.hidden=launcherIntro.hidden=id!=='apps';
   mapButton.hidden=id!=='classic'&&id!=='smart';
   doc.dispatchEvent(new CustomEvent('tabloh-pro-home-layout-changed',{detail:{layout:id}}));
  }
  function cancelPreview(){draft=null;toolbar.hidden=true;apply(saved)}
  toolbar.id='tablohProHomePreview';cancel.dataset.proHomeCancel='true';
  function show(){
   options.replaceChildren();
   for(const [id,labels] of Object.entries(specs)){
    const b=btn('','pro-home-option');b.dataset.homeLayout=id;b.setAttribute('aria-pressed',String(id===saved));
    b.append(make('strong','',t(labels[0],labels[1])),make('small','',t(labels[2],labels[3])));
    if(id===saved)b.append(make('small','pro-home-current',t('المستخدم حاليًا','Current layout')));
    b.onclick=()=>{
     if(!safe())return;
     draft=id;panel.close();const parent=settings.closest('details');if(parent?.open)parent.open=false;
     apply(id);badge.textContent=t('معاينة: ','Preview: ')+t(labels[0],labels[1]);toolbar.hidden=false;cancel.focus();
    };options.append(b)
   }
   panel.showModal()
  }
  entry.onclick=()=>{if(safe())show()};
  save.onclick=()=>{
   if(!safe()||draft===null)return;
   try{root.localStorage.setItem(KEY,draft)}catch{badge.textContent=t('تعذّر حفظ التصميم','Could not save this layout');return}
   saved=draft;draft=null;toolbar.hidden=true;apply(saved);
  };
  cancel.onclick=cancelPreview;
  doc.addEventListener('keydown',e=>{if(draft!==null&&e.key==='Escape'){e.preventDefault();cancelPreview()}});
  let previousLocked=null;
  function guard(){
   const locked=!safe();if(locked!==previousLocked){entry.disabled=locked;
   status.textContent=locked?t('غيّر التصميم بعد التوقف.','Customize when parked.'):'';previousLocked=locked}
   if(locked){if(panel.open)panel.close();if(draft!==null)cancelPreview()}
  }
  root.addEventListener('tabloh-speed-reading',e=>{
   const r=e.detail,now=Date.now();
   if(!['gps','obd'].includes(r?.source)||!Number.isFinite(r.timestamp)||r.timestamp>now||r.timestamp<at)return;
   kmh=Number.isFinite(r.kmh)&&r.kmh>=0&&r.kmh<=360?r.kmh:null;at=r.timestamp;guard();
  });
  root.addEventListener('tabloh-drive-navigation-summary',e=>{navActive=e.detail?.guiding===true||['guidance','guiding','waiting','rerouting'].includes(e.detail?.phase);guard()});
  doc.addEventListener('visibilitychange',guard);
  root.addEventListener('pagehide',()=>{if(draft!==null)cancelPreview()});
  root.addEventListener('tabloh-trip-summary',e=>{const phase=e.detail?.phase||e.detail?.state||e.detail?.status;tripActive=e.detail?.active===true||['running','recording','paused'].includes(phase);guard()});
  new MutationObserver(guard).observe(body,{attributes:true,attributeFilter:['data-driving-safety']});
  apply(saved);guard();
 }
 doc.addEventListener('tabloh-cockpit-ready',init);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(typeof window==='undefined'?globalThis:window);
