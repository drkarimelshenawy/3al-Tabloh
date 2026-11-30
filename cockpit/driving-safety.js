/* Optional distraction controls. No location permission or sensor activation. */
(function(root){'use strict';
 function next(previous,speed,now){
  if(!speed||!Number.isFinite(speed.kmh)||speed.kmh<0)return {...previous,stoppedAt:null};
  if(speed.kmh>=10)return {active:true,stoppedAt:null};
  if(!previous.active)return {active:false,stoppedAt:null};
  if(speed.kmh>2)return {active:true,stoppedAt:null};
  const stoppedAt=previous.stoppedAt??now;
  return {active:now-stoppedAt<180000,stoppedAt};
 }
 if(typeof module==='object'&&module.exports)module.exports={next};
 if(!root.document)return;
 root.document.addEventListener('DOMContentLoaded',()=>{
  const doc=root.document,panel=doc.getElementById('driveLauncherPanel');if(!panel)return;
  const en=doc.documentElement.lang==='en',say=(a,b)=>en?b:a,key='3al-tabloh:driving-safety:v1';
  let prefs={enabled:false,automatic:false},state={active:false,stoppedAt:null};
  try{const p=JSON.parse(root.localStorage.getItem(key));if(p&&typeof p==='object')prefs={enabled:p.enabled===true,automatic:p.automatic===true}}catch{}
  const active=()=>prefs.enabled|| (prefs.automatic&&state.active);
  const section=doc.createElement('section'),status=doc.createElement('p');status.setAttribute('role','status');
  const checkbox=(text,value,change)=>{const label=doc.createElement('label'),input=doc.createElement('input');input.type='checkbox';input.checked=value;input.onchange=()=>change(input.checked);label.append(input,doc.createTextNode(text));section.append(label);return input};
  function save(){try{root.localStorage.setItem(key,JSON.stringify(prefs))}catch{}render()}
  const enabled=checkbox(say('تفعيل يدوي لوضع سلامة القيادة','Manually enable Driving Safety Mode'),prefs.enabled,value=>{prefs.enabled=value;save()});
  checkbox(say('تفعيل تلقائي بقراءة سرعة موثوقة','Activate automatically with reliable speed'),prefs.automatic,value=>{prefs.automatic=value;if(!value)state={active:false,stoppedAt:null};save()});
  function render(){enabled.checked=prefs.enabled;doc.body.dataset.drivingSafety=active()?'active':'off';status.textContent=active()?say('سلامة القيادة مفعّلة؛ أوقف الوضع للتخصيص وإدارة التطبيقات.','Driving safety active. Turn it off to customize or manage apps.'):say('سلامة القيادة غير مفعّلة.','Driving safety is off.')}
  section.append(status);panel.append(section);render();
  root.addEventListener('tabloh-speed',event=>{
   if(!prefs.automatic)return;
   const was=state.active;state=next(state,event.detail,Date.now());if(state.active!==was)render()
  });
  doc.addEventListener('click',event=>{
   if(!active())return;
   const target=event.target?.closest?.('[data-auto-action="design"],[data-drive-panel="design"],#driveStudio button,#driveStudio input,#driveStudio select,#config button,#config input,#config select,.precision-fav-edit,.drive-app-favorite,.precision-favorite-editor button');
   if(target){event.preventDefault();event.stopImmediatePropagation();status.textContent=say('أوقف وضع السلامة من إعدادات AutoHome قبل التخصيص.','Turn off manual and automatic safety in settings before customizing.')}
  },true);
 });
})(typeof globalThis!=='undefined'?globalThis:this);
