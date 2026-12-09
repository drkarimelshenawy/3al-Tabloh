/* AutoHome reference layouts add a real quick-action bank; no second controller. */
(function(root){
 'use strict';
 const d=root.document;if(!d)return;
 const PATHS={
  navigation:'M3 10.5 21 3l-7.5 18-2.8-7.7L3 10.5Z',
  phone:'M7 3H4.5A1.5 1.5 0 0 0 3 4.5 16.5 16.5 0 0 0 19.5 21a1.5 1.5 0 0 0 1.5-1.5V17l-5-2-1.5 2a11 11 0 0 1-7.5-7.5L9 8 7 3Z',
  media:'M9 18V5l11-2v13M9 8l11-2M9 18a3 2 0 1 1-6 0 3 2 0 0 1 6 0Zm11-2a3 2 0 1 1-6 0 3 2 0 0 1 6 0Z',
  apps:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  standby:'M20.5 15a8 8 0 0 1-11.5-11A8.8 8.8 0 1 0 20.5 15Z',
  vehicle:'m4 10 2-5h12l2 5M3 10h18v8H3zM6 18v2m12-2v2M6 14h2m8 0h2',
  cards:'M3 5h11v7H3zM16 5h5v7h-5zM3 14h5v5H3zM10 14h11v5H10z',
  settings:'M4 7h16M4 17h16M8 4v6m8 4v6'
 };
 function init(){
  if(d.body?.dataset.runtime!=='autohome')return;
  const stage=d.querySelector('.auto-stage');
  if(!stage||stage.querySelector('.ah-reference-shortcuts'))return;
  const t=(ar,en)=>d.documentElement.lang==='en'?en:ar,make=(tag,cls)=>{const node=d.createElement(tag);if(cls)node.className=cls;return node};
  const bank=make('nav','ah-reference-shortcuts');
  bank.hidden=true;bank.setAttribute('aria-label',t('اختصارات AutoHome','AutoHome shortcuts'));
  const details=d.getElementById('driveLauncherPanel');
  function actionTrigger(action,button){
   if(action==='standby')return d.querySelector('.standby-open')?.click();
   if(action==='vehicle')return d.querySelector('.auto-vehicle [data-auto-action=vehicle]')?.click();
   if(action==='cards'){
    if(!details)return;
    d.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual',trigger:button}}));
    return details.querySelector('.autohome-card-config')?.click();
   }
  }
  const targets=[
   ['navigation',t('الملاحة','Navigation')],['phone',t('الهاتف','Phone')],['media',t('الموسيقى','Music')],['apps',t('التطبيقات','Apps')],
   ['standby',t('الاستعداد','Standby')],['vehicle',t('المركبة','Vehicle')],['cards',t('الكروت','Cards')],['settings',t('الإعدادات','Settings')]
  ];
  for(const [i,[action,label]] of targets.entries()){
   const btn=make('button','ah-reference-action'),caption=make('span');
   btn.type='button';btn.dataset.ahShortcut=action;btn.title=label;
   if(i>=4)btn.dataset.studioAction='';
   const svg=d.createElementNS('http://www.w3.org/2000/svg','svg'),p=d.createElementNS('http://www.w3.org/2000/svg','path');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   p.setAttribute('d',PATHS[action]);svg.append(p);caption.textContent=label;btn.append(svg,caption);
   if(['standby','vehicle','cards'].includes(action))btn.onclick=()=>actionTrigger(action,btn);
   else btn.dataset.autoAction=action;
   bank.append(btn);
  }
  stage.append(bank);
  const dockSettings=d.querySelector('.precision-sidebar [data-auto-action="settings"] span');
  if(dockSettings)dockSettings.textContent=t('الإعدادات','Settings');
  const dockHome=d.querySelector('.precision-sidebar [data-auto-action="launcher"] span');
  if(dockHome)dockHome.textContent=t('الرئيسية','Home');
  function sync(){
   const theme=d.body.dataset.cockpitTheme;
   bank.hidden=theme!=='lounge'&&theme!=='studio';
  }
  sync();d.addEventListener('tabloh-cockpit-theme-changed',sync);
 }
 d.addEventListener('tabloh-cockpit-ready',init,{once:true});
 if(d.readyState!=='loading'&&d.querySelector('.auto-stage'))init();
})(globalThis);
