/* Smart Services: opt-in stationary review and current-session recovery. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../intelligence/core.js'));else if(root.TablohIntelligenceCore)root.document.addEventListener('DOMContentLoaded',()=>factory(root.TablohIntelligenceCore).mount(root));})(globalThis,function factory(core){
 'use strict';
 const EVENTS=Object.freeze(['obd.connected','obd.lost','gps.lost','gps.restored','internet.lost','trip.ended','navigation.started','navigation.ended','vehicle.alert','power.changed','internet.restored']);
 const ACTIONS=Object.freeze(['suggest.health','suggest.parking','suggest.maps','suggest.trip.end','notify','review.health','review.maps','review.trip','review.media','recover.gps']);
 const CONDITIONS=Object.freeze(['always','offline','obd-disconnected','low-battery','navigation-active','gps-ready','motion-stationary']);
 const KEY='3al-tabloh:automation-center:v1';
 const HISTORY_KEY='3al-tabloh:automation-history:v1';
 const RESULTS=['executed','declined','failed','unknown-condition','condition-false','duplicate','conflict','cooldown','unsupported','capacity','disabled'];
 function normalizeHistory(value,now=Date.now()){
  if(!Array.isArray(value))return [];
  return value.slice(-100).filter(x=>x&&EVENTS.includes(x.eventType)&&ACTIONS.includes(x.action)&&RESULTS.includes(x.result)&&Number.isSafeInteger(x.at)&&x.at<=now&&now-x.at<=7*86400000).map(x=>({eventType:x.eventType,action:x.action,result:x.result,at:x.at})).slice(-50);
 }
 function normalize(value){
  if(!value||value.version!==1||!Array.isArray(value.rules)||value.rules.length>20||typeof value.enabled!=='boolean')throw Error('invalid-automation-settings');
  const ids=new Set();
  const rules=value.rules.map(r=>{
   if(!r||typeof r.id!=='string'||!/^r[0-9]{1,12}$/.test(r.id)||ids.has(r.id)||!EVENTS.includes(r.when)||!ACTIONS.includes(r.action)||!CONDITIONS.includes(r.condition)||typeof r.enabled!=='boolean')throw Error('invalid-automation-rule');
   ids.add(r.id);return {id:r.id,when:r.when,action:r.action,condition:r.condition,enabled:r.enabled,priority:Number.isInteger(r.priority)?Math.max(-10,Math.min(10,r.priority)):0};
  });
  return {version:1,enabled:value.enabled,retainHistory:value.retainHistory===true,rules};
 }
 function defaults(){return {version:1,enabled:false,rules:[
  {id:'r1',when:'obd.lost',action:'suggest.health',condition:'always',enabled:false},
  {id:'r2',when:'gps.lost',action:'suggest.health',condition:'always',enabled:false},
  {id:'r3',when:'internet.lost',action:'suggest.maps',condition:'offline',enabled:false},
  {id:'r4',when:'trip.ended',action:'suggest.parking',condition:'always',enabled:false}
 ]}}
 function ruleConditions(condition){
  return condition==='offline'?[{key:'internet',equals:false}]:condition==='obd-disconnected'?[{key:'obd',equals:false}]:condition==='low-battery'?[{key:'batteryLow',equals:true}]:condition==='navigation-active'?[{key:'navigation',equals:true}]:condition==='gps-ready'?[{key:'gps',equals:'good'}]:condition==='motion-stationary'?[{key:'motion',equals:'stationary'}]:[];
 }
 function additionalTemplates(){return [
  {when:'navigation.started',action:'suggest.maps',condition:'offline',enabled:false,priority:1},
  {when:'navigation.ended',action:'suggest.trip.end',condition:'always',enabled:false,priority:0},
  {when:'vehicle.alert',action:'suggest.health',condition:'always',enabled:false,priority:5},
  {when:'power.changed',action:'notify',condition:'low-battery',enabled:false,priority:2}
 ]}
 const DIRECT_ACTIONS=Object.freeze(['review.health','review.maps','review.trip','review.media','recover.gps']);
 function conditionsForRule(r){const conditions=ruleConditions(r.condition);if(DIRECT_ACTIONS.includes(r.action)&&r.condition!=='motion-stationary')conditions.push({key:'motion',equals:'stationary'});return conditions}
 function createSession({clock=Date.now,onSuggestion=()=>{},onEvent=null,onAction=()=>false}={}){
  const handlers=Object.fromEntries(ACTIONS.map(action=>[action,()=>{if(DIRECT_ACTIONS.includes(action))return onAction(action);onSuggestion(action);return true}]));
  const engine=core.createAutomation({clock,handlers,maxHistory:50,cooldownMs:60000});
  const bus=core.createBus({clock,maxEntries:256});
  let config=defaults(),states={},context={},obdAt=null,powerAt=null,navAt=null,lastAlertAt=null,gpsAt=null,gpsGoodAt=null,gpsLastSample=null,gpsBarrier=null,motionAt=null,motionLastSample=null,counter=0,epoch=0,delivery=Promise.resolve([]);
  function snapshot(){const copy={...context};if(obdAt===null||clock()-obdAt>15000||clock()<obdAt)delete copy.obd;if(powerAt===null||clock()-powerAt>15000||clock()<powerAt)delete copy.batteryLow;if(navAt===null||clock()-navAt>30000||clock()<navAt)delete copy.navigation;if(gpsAt===null||clock()-gpsAt>15000||clock()<gpsAt)delete copy.gps;if(motionAt===null||clock()-motionAt>5000||clock()<motionAt)delete copy.motion;return copy}
  bus.subscribe('*',event=>{const mark=epoch,current=snapshot();delivery=engine.run(event,current).then(rows=>mark===epoch?rows:[])});
  function configure(value){config=normalize(value);engine.setEnabled(false);engine.setRules(config.rules.map(r=>({id:r.id,when:r.when,action:r.action,enabled:r.enabled,priority:r.priority,conditions:conditionsForRule(r)})));engine.setEnabled(config.enabled);reset();return config}
  function reset(){states={};context={};obdAt=null;powerAt=null;navAt=null;lastAlertAt=null;gpsAt=null;gpsGoodAt=null;gpsLastSample=null;gpsBarrier=null;motionAt=null;motionLastSample=null;epoch++;engine.invalidate();}
  function edge(key,value,on,off){
   const previous=states[key];states[key]=value;
   if(previous===undefined||previous===value)return null;
   return value===true?on:off;
  }
  function observe(channel,detail){
   if(!config.enabled&&typeof onEvent!=='function')return Promise.resolve([]);
   let type=null;
   if(channel==='obd'&&typeof detail?.connected==='boolean'){
    context.obd=detail.connected;obdAt=clock();type=edge('obd',detail.connected,'obd.connected','obd.lost');
   }else if(channel==='network'){
    context.internet=detail===false?false:undefined;
    if(typeof detail==='boolean')type=edge('network',detail,'internet.restored','internet.lost');else delete states.network;
   }else if(channel==='gps'){
    const now=clock(),phase=detail?.phase,fix=detail?.fix||detail?.mapFix;
    if(['tracking','located','approximate','weak'].includes(phase)){
     const quality=core.quality(fix,{now,purpose:'navigation'}),at=fix?.timestamp;
     if(['good','limited','approximate'].includes(quality)&&at<=now&&(gpsLastSample===null||at>gpsLastSample)&&(gpsBarrier===null||at>gpsBarrier)){
      gpsLastSample=at;gpsAt=at;
      const good=quality==='good'&&['tracking','located'].includes(phase)&&fix===detail.fix;
      context.gps=good?'good':quality==='approximate'||phase==='approximate'?'approximate':'limited';
      if(good){gpsGoodAt=at;type=edge('gps',true,'gps.restored','gps.lost')}
     }
    }else if(['denied','unavailable','error','error-active','unsupported'].includes(phase)){
     const recent=states.gps===true&&gpsGoodAt!==null&&now>=gpsGoodAt&&now-gpsGoodAt<=15000;
     gpsAt=now;gpsBarrier=now;context.gps='unavailable';states.gps=false;gpsGoodAt=null;
     if(recent)type='gps.lost';
    }else if(['stopped','request','waiting','recovering'].includes(phase)){
     delete context.gps;gpsAt=null;gpsBarrier=now;
     if(phase==='stopped'){delete states.gps;gpsGoodAt=null}
    }
   }else if(channel==='motion'){
    const evidence=core.selectedSpeed(detail,clock());
    if(!evidence){delete context.motion;motionAt=null}
    else if(motionLastSample===null||evidence.at>motionLastSample){motionLastSample=evidence.at;motionAt=evidence.at;context.motion=evidence.motion}
   }else if(channel==='navigation'){
    const phase=detail?.phase,active=['guidance','guiding','waiting','rerouting'].includes(phase),inactive=['idle','preview','arrived'].includes(phase);
    if(active||inactive){context.navigation=active;navAt=clock();type=edge('navigation',active,'navigation.started','navigation.ended')}
    else{delete context.navigation;delete states.navigation;navAt=null}
   }else if(channel==='power'){
    const now=clock();
    if(typeof detail?.low==='boolean'&&Number.isSafeInteger(detail.at)&&detail.at<=now&&now-detail.at<=15000&&(powerAt===null||detail.at>powerAt)){
     powerAt=detail.at;context.batteryLow=detail.low;
     const previous=states.power;states.power=detail.low;
     if(detail.low&&previous!==true)type='power.changed';
    }
   }else if(channel==='vehicle-alert'){
    const now=clock();
    if(['mil','new-codes'].includes(detail?.kind)&&Number.isSafeInteger(detail.at)&&detail.at<=now&&now-detail.at<=30000&&(lastAlertAt===null||detail.at>lastAlertAt)){lastAlertAt=detail.at;type='vehicle.alert'}
   }else if(channel==='trip'){
    const phase=detail?.error?null:detail?.phase;
    if(['running','paused'].includes(phase))states.trip=true;
    else if(phase==='finished'){if(states.trip===true)type='trip.ended';states.trip=false}
    else delete states.trip;
   }
   if(!type)return Promise.resolve([]);
   const event={id:'edge:'+ ++counter,source:'cockpit',type,at:clock()};
   if(typeof onEvent==='function')try{onEvent(Object.freeze({type:event.type,at:event.at}))}catch{}
   if(!config.enabled)return Promise.resolve([]);
   const outcome=bus.publish(event);return outcome.status==='delivered'?delivery:Promise.resolve([]);
  }
  async function simulate(ruleId){
   const rule=config.rules.find(r=>r.id===ruleId);
   if(!rule)return [];
   // Separate engine prevents simulation changing production history or cooldown.
   const preview=core.createAutomation({clock,handlers:Object.fromEntries(ACTIONS.map(a=>[a,()=>{throw Error('dry-run-only')}]))});
   preview.setRules([{id:rule.id,when:rule.when,action:rule.action,enabled:true,conditions:conditionsForRule(rule)}]);
   return preview.run({id:'preview',source:'preview',type:rule.when,at:clock()},snapshot(),{dryRun:true});
  }
  return Object.freeze({configure,observe,reset,simulate,history:engine.history,clearHistory:engine.clearHistory});
 }
 const SERVICE_NOTICES=Object.freeze({'gps.lost':'notice','gps.restored':'info','internet.lost':'notice','power.changed':'notice','navigation.ended':'info','navigation.started':'info','trip.ended':'notice','internet.restored':'info','obd.connected':'info','obd.lost':'notice'});
 // Retain only device-level notices, not OBD, navigation, trip or vehicle data.
 const NOTICE_KEY='tabloh:local-device-notices:v1',NOTICE_AGE=7*24*60*60*1000;
 const RETAINED_NOTICE_KINDS=Object.freeze(['gps.lost','gps.restored','internet.lost','power.changed']);
 function normalizeDeviceNotices(value,now=Date.now()){
  if(!Array.isArray(value)||!Number.isSafeInteger(now))return [];
  const unique=new Map();
  for(const row of value.slice(-100)){
   if(!RETAINED_NOTICE_KINDS.includes(row?.kind)||!Number.isSafeInteger(row.at)||row.at<0||row.at>now||now-row.at>NOTICE_AGE||typeof row.read!=='boolean')continue;
   const key=row.kind+':'+row.at,old=unique.get(key);
   unique.set(key,{kind:row.kind,at:row.at,read:row.read||old?.read===true});
  }
  return [...unique.values()].sort((a,b)=>a.at-b.at||a.kind.localeCompare(b.kind)).slice(-30);
 }
 // Only existing same-page review surfaces; never route to arbitrary URLs,
 // start tracking, send OBD commands or change a preference from a notice.
 const REVIEW_TARGETS=Object.freeze({
  'suggest.health':'phase08-system-health','suggest.maps':'navigationPanel','suggest.parking':'tripTrackingPanel','suggest.trip.end':'tripTrackingPanel',
  notify:'phase08-system-health','gps.lost':'phase08-system-health','gps.restored':'phase08-system-health','internet.lost':'navigationPanel','power.changed':'phase08-system-health',
  'navigation.ended':'tripTrackingPanel','navigation.started':'navigationPanel','trip.ended':'tripTrackingPanel','internet.restored':'phase08-system-health','obd.connected':'phase08-system-health','obd.lost':'phase08-system-health','review.health':'phase08-system-health','review.maps':'navigationPanel','review.trip':'tripTrackingPanel','review.media':'localMediaPanel','recover.gps':'phase08-system-health',mil:'phase08-system-health','new-codes':'phase08-system-health',disconnect:'phase08-system-health'
 });
 function reviewTarget(kind){return Object.hasOwn(REVIEW_TARGETS,kind)?REVIEW_TARGETS[kind]:null}
 function openReview(doc,kind,allowed,focus=true){
  if(typeof allowed!=='function'||!allowed())return false;
  const id=reviewTarget(kind),target=id&&doc.getElementById(id);
  if(!target||target.tagName!=='DETAILS'||!target.isConnected||target.hidden||!allowed())return false;
  const chain=[];for(let node=target;node;node=node.parentElement)if(node.tagName==='DETAILS')chain.unshift(node);
  if(chain.some(node=>node.hidden)||!allowed())return false;
  for(const node of chain)node.open=true;
  const title=target.querySelector('summary');if(focus&&title){title.scrollIntoView?.({block:'nearest'});title.focus?.({preventScroll:true})}
  return true;
 }
 function createNoticeInbox(clock=Date.now){
 const kinds=Object.freeze({mil:'warning','new-codes':'notice',disconnect:'info','suggest.health':'notice','suggest.maps':'info','suggest.parking':'info','suggest.trip.end':'info',notify:'notice',...SERVICE_NOTICES,'review.health':'info','review.maps':'info','review.trip':'info','review.media':'info','recover.gps':'notice'});
 let rows=[],sequence=0,quiet=false;const last=new Map();
 function add(kind,at=clock()){
  const now=clock();
  if(!Object.hasOwn(kinds,kind)||!Number.isSafeInteger(at)||at<0||at>now||now-at>30000||quiet&&kinds[kind]==='info')return false;
  if(last.has(kind)&&at-last.get(kind)<90000)return false;
  last.set(kind,at);rows.push({id:++sequence,kind,severity:kinds[kind],at,read:false});if(rows.length>30)rows.shift();return true;
 }
 function prune(){const now=clock();rows=rows.filter(row=>row.at<=now&&now-row.at<=NOTICE_AGE)}
 function list(filter='all'){prune();return rows.filter(row=>filter==='all'||filter==='unread'&&!row.read||row.severity===filter).map(row=>({...row})).sort((a,b)=>Number(a.read)-Number(b.read)||({warning:3,notice:2,info:1}[b.severity]-{warning:3,notice:2,info:1}[a.severity])||b.at-a.at||b.id-a.id)}
 function restoreDevice(value){
  rows=rows.filter(row=>!RETAINED_NOTICE_KINDS.includes(row.kind));
  for(const kind of RETAINED_NOTICE_KINDS)last.delete(kind);
  for(const row of normalizeDeviceNotices(value,clock())){
   rows.push({...row,id:++sequence,severity:kinds[row.kind]});last.set(row.kind,row.at);
  }
  rows.sort((a,b)=>a.at-b.at||a.id-b.id);rows=rows.slice(-30);
 }
 function clearVehicleContext(){
  prune();
  rows=rows.filter(row=>RETAINED_NOTICE_KINDS.includes(row.kind));
  for(const kind of last.keys())if(!RETAINED_NOTICE_KINDS.includes(kind))last.delete(kind);
 }
 return Object.freeze({add,list,clearVehicleContext,read:id=>{const row=rows.find(x=>x.id===id);if(row)row.read=true},readAll:()=>{for(const row of rows)row.read=true},setQuiet:value=>{quiet=value===true},clear:()=>{rows=[];last.clear()},restoreDevice,deviceSnapshot:()=>normalizeDeviceNotices(rows,clock())});
}
 function mount(win){
  const doc=win.document,panel=doc?.getElementById('gpsPanel');if(!panel||!core)return;
  const en=()=>doc.documentElement.lang==='en',say=(a,b)=>en()?b:a;
  const names={
   'obd.connected':['اتصال OBD','OBD connected'],'obd.lost':['انقطاع OBD','OBD disconnected'],'gps.lost':['فقد GPS','GPS lost'],'gps.restored':['استعادة GPS','GPS restored'],'internet.lost':['انقطاع الشبكة','Device offline'],'trip.ended':['انتهاء الرحلة','Trip finished'],
   'suggest.health':['اقتراح فحص النظام','Suggest system checkup'],'suggest.parking':['اقتراح حفظ الركنة بعد التوقف','Suggest parking after stopping'],'suggest.maps':['اقتراح مراجعة الخرائط غير المتصلة','Suggest reviewing offline maps'],
   'navigation.started':['بدء الملاحة','Navigation started'],'navigation.ended':['انتهاء الملاحة','Navigation ended'],'vehicle.alert':['تنبيه فحص المركبة','Vehicle check alert'],'power.changed':['قراءة انخفاض البطارية','Low battery observation'],'suggest.trip.end':['اقتراح مراجعة الرحلة بعد الركن','Suggest reviewing trip after parking'],notify:['اقتراح مراجعة الطاقة','Suggest reviewing power'],'low-battery':['بطارية منخفضة حسب الفحص','Low battery reported by checkup'],'navigation-active':['الملاحة نشطة حسب آخر حالة','Navigation active in last observation'],
   'gps-ready':['موقع دقيق وحديث','Recent precise location'],'motion-stationary':['آخر قراءة سرعة حديثة تشير للتوقف','Recent speed reading indicates stationary'],always:['بدون شرط إضافي','No additional condition'],offline:['الجهاز يبلغ عن عدم الاتصال','Device reports offline'],'obd-disconnected':['محول OBD غير متصل','OBD disconnected'],
   'internet.restored':['استعادة اتصال الشبكة','Network connection restored'],'review.health':['فتح فحص النظام بعد التوقف','Open health review when stationary'],'review.maps':['فتح مراجعة الخرائط بعد التوقف','Open map review when stationary'],'review.trip':['فتح إدارة الرحلة بعد التوقف','Open trip review when stationary'],'review.media':['فتح الوسائط بعد التوقف','Open media review when stationary'],'recover.gps':['طلب استعادة جلسة GPS الحالية بعد التوقف','Request current GPS recovery when stationary'],declined:['لم يُنفذ الإجراء','Action declined'],failed:['تعذر الإجراء','Action failed'],executed:['تم تنفيذ الإجراء أو تسجيل الاقتراح','Action executed or suggestion recorded'],'would-run':['كان سينفذ الإجراء أو الاقتراح','Would execute action or suggestion'],'unknown-condition':['الشرط غير متحقق','Condition unverified'],'condition-false':['الشرط غير مستوفى','Condition false'],cooldown:['فترة منع التكرار','Cooldown'],conflict:['تعارض','Conflict'],duplicate:['مكرر','Duplicate']
  };
  const label=x=>names[x]?.[en()?1:0]||say('غير متاح','Unavailable');
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text)n.textContent=text;return n};
  const section=el('details');section.dataset.automationCenter='true';section.append(el('summary',say('مركز الأتمتة الذكية','Smart Automation Center')));
  const note=el('p',say('قواعد محلية أثناء فتح الشاشة. يمكنك اختيار فتح مراجعة محددة أو طلب استعادة GPS الحالية تلقائيًا، فقط مع قراءة توقف حديثة ودون وضع أمان القيادة. لا حفظ موقع أو تغيير مركبة أو بدء رحلة تلقائيًا. عدّل القواعد بعد الركن.','Local rules while the screen is open. Explicitly select automatic review opening or current GPS recovery; only with fresh stationary evidence and inactive driving safety. No automatic location save, vehicle selection or trip start. Edit rules while parked.'));
  const controls=el('div'),rows=el('div'),history=el('div'),status=el('p');
  const retain=el('input'),retainLabel=el('label'),filter=el('select');retain.type='checkbox';retainLabel.append(retain,doc.createTextNode(say(' حفظ سجل منقح على الجهاز لمدة 7 أيام',' Keep redacted history on device for 7 days')));
  for(const value of ['all',...RESULTS]){const option=el('option',value==='all'?say('كل النتائج','All results'):label(value));option.value=value;filter.append(option)}
  filter.setAttribute('aria-label',say('تصفية نتائج الأتمتة','Filter automation results'));status.setAttribute('role','status');
  const global=el('input');global.type='checkbox';const master=el('label');master.append(global,doc.createTextNode(say(' تفعيل الأتمتة',' Enable automation')));
  const add=el('button',say('إضافة قاعدة','Add rule')),clear=el('button',say('مسح سجل الجلسة','Clear session history'));add.type=clear.type='button';
  const templates=el('button',say('إضافة قوالب الملاحة والطاقة والفحص','Add navigation, power and check templates'));templates.type='button';
  controls.append(master,retainLabel,filter,add,templates,clear);section.append(note,controls,rows,status,history);panel.append(section);
  const inbox=createNoticeInbox(),inboxPanel=el('details'),inboxHeading=el('summary',say('مركز التنبيهات المحلية','Local notification center')),noticeFilter=el('select'),noticeList=el('div');
  inboxPanel.dataset.localNotificationCenter='true';
  for(const [v,ar,eng] of [['all','الكل','All'],['unread','غير مقروء','Unread'],['warning','تحذير','Warning'],['notice','ملاحظة','Notice'],['info','معلومة','Info']]){const option=el('option',say(ar,eng));option.value=v;noticeFilter.append(option)}
  noticeFilter.setAttribute('aria-label',say('تصفية التنبيهات','Filter notices'));
  const inboxClear=el('button',say('مسح تنبيهات الجلسة','Clear session notices')),markAll=el('button',say('تعليم الكل كمقروء','Mark all read'));inboxClear.type=markAll.type='button';
  const serviceNotices=el('input'),quietNotices=el('input'),retainNotices=el('input'),serviceLabel=el('label'),quietLabel=el('label'),retainedLabel=el('label'),noticeStatus=el('p');
  serviceNotices.type=quietNotices.type=retainNotices.type='checkbox';noticeStatus.setAttribute('role','status');
  retainedLabel.append(retainNotices,doc.createTextNode(say(' حفظ تنبيهات الجهاز المنقحة لمدة 7 أيام (بدون تنبيهات المركبة)',' Keep redacted device notices for 7 days (excludes vehicle notices)')));
  serviceLabel.append(serviceNotices,doc.createTextNode(say(' تنبيهات الخدمات لهذه الجلسة',' Service notices for this session')));
  quietLabel.append(quietNotices,doc.createTextNode(say(' إخفاء التنبيهات المعلوماتية الجديدة (لا يغير أصوات التطبيق)',' Suppress new informational inbox notices (does not change app audio)')));
  let serviceNoticeOptIn=false,retainDevice=false;
  try{const saved=JSON.parse(win.localStorage.getItem(NOTICE_KEY)||'null');if(saved?.enabled===true){retainDevice=true;inbox.restoreDevice(saved.rows)}}catch{}
  retainNotices.checked=retainDevice;
  function persistNotices(){try{if(retainDevice)win.localStorage.setItem(NOTICE_KEY,JSON.stringify({enabled:true,rows:inbox.deviceSnapshot()}));else win.localStorage.removeItem(NOTICE_KEY);return true}catch{noticeStatus.textContent=say('تعذر تحديث سجل التنبيهات المحفوظ.','Could not update saved notice history.');return false}}
  persistNotices();
  inboxPanel.append(inboxHeading,el('p',say('مراجعة بعد الركن فقط. لا يقرأ المركز إشعارات الهاتف ولا يضيف أصواتًا أو تنبيهات خارجية.','Review while parked. This does not read phone notifications or add sounds or external alerts.')),serviceLabel,quietLabel,retainedLabel,noticeFilter,noticeList,markAll,inboxClear,noticeStatus);panel.append(inboxPanel);
  let config=defaults(),stationary=false,storedHistory=[];
  try{const raw=win.localStorage.getItem(KEY);if(raw)config=normalize(JSON.parse(raw))}catch{status.textContent=say('الإعدادات غير متاحة؛ الأتمتة متوقفة.','Settings unavailable; automation is off.')}
  try{if(config.retainHistory)storedHistory=normalizeHistory(JSON.parse(win.localStorage.getItem(HISTORY_KEY)||'[]'));else win.localStorage.removeItem(HISTORY_KEY)}catch{}
  function persistHistory(){try{if(config.retainHistory)win.localStorage.setItem(HISTORY_KEY,JSON.stringify(normalizeHistory(storedHistory)));else win.localStorage.removeItem(HISTORY_KEY)}catch{status.textContent=say('تعذر تحديث سجل الجهاز.','Could not update on-device history.')}}
  persistHistory();
  const actionAllowed=()=>running()&&panel.open&&!section.open&&stationary&&stationaryAt!==null&&Date.now()>=stationaryAt&&Date.now()-stationaryAt<=5000&&doc.body.dataset.drivingSafety!=='active'&&config.enabled;
  const session=createSession({onAction:async action=>{
   const previous=config,allowed=()=>config===previous&&actionAllowed();if(!allowed())return false;
   if(action==='recover.gps'){const api=win.TablohGpsScreen;if(typeof api?.requestReviewedRecovery!=='function')return false;return await api.requestReviewedRecovery(allowed)==='requested'}
   return openReview(doc,action,allowed,false);
  },onEvent:event=>{if(serviceNoticeOptIn&&Object.hasOwn(SERVICE_NOTICES,event.type)&&running()&&inbox.add(event.type,event.at)){persistNotices();drawInbox()}}});
  session.configure(config);
  const running=()=>!doc.hidden&&['drive','autohome'].includes(doc.body?.dataset.runtime)&&!doc.documentElement.dataset.managedCockpitBlocked;
  let stationaryAt=null;
  const editing=()=>running()&&section.open&&panel.open&&stationary&&doc.body.dataset.drivingSafety!=='active'&&stationaryAt!==null&&Date.now()>=stationaryAt&&Date.now()-stationaryAt<=5000;
  const canReview=()=>running()&&panel.open&&inboxPanel.open&&stationary&&stationaryAt!==null&&Date.now()>=stationaryAt&&Date.now()-stationaryAt<=5000&&doc.body.dataset.drivingSafety!=='active';
  function drawInbox(){
   inboxHeading.textContent=say('مركز التنبيهات المحلية','Local notification center')+' ('+inbox.list('unread').length+')';
   inboxClear.textContent=retainDevice?say('مسح التنبيهات الحالية والمحفوظة','Clear current and saved notices'):say('مسح تنبيهات الجلسة','Clear session notices');
   noticeList.replaceChildren();serviceLabel.hidden=quietLabel.hidden=retainedLabel.hidden=noticeStatus.hidden=noticeFilter.hidden=markAll.hidden=inboxClear.hidden=!canReview();
   if(!canReview())return;
   const titles={mil:say('لمبة الأعطال مضاءة؛ راجع الفحص بعد الركن','Check-engine light; review while parked'),'new-codes':say('كود محفوظ جديد مقارنة بالفحص السابق','Stored code not seen in previous scan'),disconnect:say('انقطاع محوّل OBD','OBD adapter disconnected')};
   const severity={warning:say('تحذير','Warning'),notice:say('ملاحظة','Notice'),info:say('معلومة','Info')};
   const entries=inbox.list(noticeFilter.value||'all');
   for(const row of entries){const item=el('div'),p=el('p',severity[row.severity]+' · '+(titles[row.kind]||label(row.kind))+' · '+new Date(row.at).toLocaleTimeString(en()?'en-GB':'ar-EG'));item.append(p);
    if(reviewTarget(row.kind)){
     const action=el('button',say('افتح المراجعة','Open review'));action.type='button';
     action.onclick=()=>{
      const allowed=()=>canReview()&&action.isConnected&&inbox.list().some(x=>x.id===row.id&&x.kind===row.kind);
      if(!allowed())return;
      if(openReview(doc,row.kind,allowed)){inbox.read(row.id);persistNotices()}
      else if(allowed())noticeStatus.textContent=say('واجهة المراجعة غير متاحة هنا.','Review surface unavailable here.');
      drawInbox();
     };item.append(action);
    }
    if(!row.read){const button=el('button',say('تمت القراءة','Mark read'));button.type='button';button.onclick=()=>{if(canReview()){inbox.read(row.id);persistNotices();drawInbox()}};item.append(button)}noticeList.append(item)}
   if(!entries.length)noticeList.append(el('p',say('لا توجد تنبيهات مطابقة','No matching notices')));
  }
  noticeFilter.onchange=drawInbox;inboxClear.onclick=()=>{if(canReview()){inbox.clear();persistNotices();drawInbox()}};
  markAll.onclick=()=>{if(canReview()){inbox.readAll();persistNotices();drawInbox()}};
  serviceNotices.onchange=()=>{if(canReview()){serviceNoticeOptIn=serviceNotices.checked;session.reset();if(serviceNoticeOptIn)receive('network',win.navigator?.onLine)}else serviceNotices.checked=serviceNoticeOptIn};
  quietNotices.onchange=()=>{if(canReview())inbox.setQuiet(quietNotices.checked);else quietNotices.checked=!quietNotices.checked};
  retainNotices.onchange=()=>{
   if(!canReview()){retainNotices.checked=retainDevice;return}
   const previous=retainDevice;retainDevice=retainNotices.checked;
   if(!persistNotices()){retainDevice=previous;retainNotices.checked=previous;return}
   noticeStatus.textContent=retainDevice?say('التنبيهات العامة فقط تُحفظ على الجهاز؛ لا تتم مزامنتها.','Only general device notices are saved locally; they are not synced.'):say('تم حذف سجل التنبيهات المحفوظ؛ تظل الجلسة الحالية مؤقتة.','Saved notice history cleared; the current session remains temporary.');
   drawInbox();
  };
  inboxPanel.addEventListener('toggle',drawInbox);
  win.addEventListener('tabloh-local-notice',e=>{if(running()&&['mil','new-codes','disconnect'].includes(e.detail?.kind)&&inbox.add(e.detail.kind,e.detail.at))drawInbox()});
  function drawHistory(){
   history.replaceChildren();
   if(!editing())return;
   history.append(el('p',config.retainHistory?say('آخر 50 نتيجة منقحة خلال 7 أيام','Last 50 redacted results within 7 days'):say('سجل الجلسة (آخر 50 نتيجة، لا يُحفظ بعد الإغلاق)','Session history (last 50 results, not saved after closing)')));
   for(const entry of (config.retainHistory?normalizeHistory(storedHistory):session.history()).slice().reverse().filter(x=>filter.value==='all'||x.result===filter.value))history.append(el('p',label(entry.eventType)+' · '+label(entry.action)+' · '+label(entry.result)));
  }
  function save(next){
   if(!editing())return;
   try{const valid=normalize(next);win.localStorage.setItem(KEY,JSON.stringify(valid));const previouslyRetained=config.retainHistory;config=valid;if(!config.retainHistory){storedHistory=[];persistHistory()}else if(!previouslyRetained){storedHistory=[];persistHistory()}session.configure(config);status.textContent='';render()}
   catch{status.textContent=say('تعذر حفظ الإعدادات؛ لم يتم تفعيل التغيير.','Settings could not be saved; change not applied.');render()}
  }
  function modify(id,patch){save({...config,rules:config.rules.map(r=>r.id===id?{...r,...patch}:r)})}
  function selector(title,values,value,change){
   const l=el('label',title+' '),select=el('select');
   for(const v of values){const option=el('option',label(v));option.value=v;select.append(option)}
   select.value=value;select.onchange=()=>change(select.value);l.append(select);return l;
  }
  function render(){
   drawInbox();global.checked=config.enabled;retain.checked=config.retainHistory===true;rows.replaceChildren();
   controls.hidden=rows.hidden=!editing();
   if(!editing()){history.replaceChildren();return}
   for(const rule of config.rules){
    const row=el('div'),enabled=el('input'),check=el('label');enabled.type='checkbox';enabled.checked=rule.enabled;enabled.onchange=()=>modify(rule.id,{enabled:enabled.checked});
    check.append(enabled,doc.createTextNode(say(' مفعلة',' Enabled')));
    const preview=el('button',say('محاكاة','Simulate')),remove=el('button',say('حذف القاعدة','Delete rule'));preview.type=remove.type='button';
    preview.onclick=async()=>{if(!editing())return;const result=await session.simulate(rule.id);if(editing())status.textContent=say('المحاكاة: ','Simulation: ')+label(result[0]?.result)};
    remove.onclick=()=>save({...config,rules:config.rules.filter(x=>x.id!==rule.id)});
    const priority=el('input'),priorityLabel=el('label',say('الأولوية (-10 إلى 10) ','Priority (-10 to 10) '));priority.type='number';priority.min='-10';priority.max='10';priority.step='1';priority.value=String(rule.priority??0);priority.onchange=()=>{const n=priority.valueAsNumber;if(Number.isInteger(n)&&n>=-10&&n<=10)modify(rule.id,{priority:n});else priority.value=String(rule.priority??0)};priorityLabel.append(priority);
    row.append(check,priorityLabel,selector(say('عندما','When'),EVENTS,rule.when,when=>modify(rule.id,{when})),selector(say('إذا','If'),CONDITIONS,rule.condition,condition=>modify(rule.id,{condition})),selector(say('نفّذ','Then'),ACTIONS,rule.action,action=>modify(rule.id,{action})),preview,remove);rows.append(row);
   }
   add.disabled=config.rules.length>=20;templates.disabled=config.rules.length>=20;drawHistory();
  }
  global.onchange=()=>save({...config,enabled:global.checked});
  retain.onchange=()=>save({...config,retainHistory:retain.checked});filter.onchange=drawHistory;
  add.onclick=()=>{let i=1;while(config.rules.some(r=>r.id==='r'+i))i++;save({...config,rules:[...config.rules,{id:'r'+i,when:'obd.lost',action:'suggest.health',condition:'always',enabled:false}]})};
  templates.onclick=()=>{if(!editing())return;const rules=config.rules.slice();for(const template of additionalTemplates()){if(rules.length>=20)break;if(rules.some(r=>r.when===template.when&&r.action===template.action&&r.condition===template.condition))continue;let i=1;while(rules.some(r=>r.id==='r'+i))i++;rules.push({...template,id:'r'+i})}save({...config,rules})};
  clear.onclick=()=>{if(editing()){session.clearHistory();storedHistory=[];persistHistory();drawHistory()}};
  const receive=(channel,detail)=>{if(running()&&(config.enabled||serviceNoticeOptIn))void session.observe(channel,detail).then(results=>{if(running()&&config.enabled){for(const row of results)if(row.result==='executed')inbox.add(row.action,row.at);if(results.length){persistNotices();drawInbox()}}if(config.retainHistory&&results.length){storedHistory=normalizeHistory([...storedHistory,...results]);persistHistory()}if(editing())drawHistory()})};
  for(const [event,channel] of [['tabloh-obd-readings','obd'],['tabloh-gps-fix','gps'],['tabloh-trip-summary','trip'],['tabloh-drive-navigation-summary','navigation'],['tabloh-device-power-check','power'],['tabloh-local-notice','vehicle-alert']])win.addEventListener(event,e=>receive(channel,channel==='navigation'?{phase:e.detail?.phase}:channel==='vehicle-alert'?{kind:e.detail?.kind,at:e.detail?.at}:e.detail));
  win.addEventListener('offline',()=>receive('network',false));win.addEventListener('online',()=>receive('network',true));
  let reviewTimer=null;
  const clearReviewTimer=()=>{if(reviewTimer!==null)win.clearTimeout(reviewTimer);reviewTimer=null};
  win.addEventListener('tabloh-speed',e=>{const x=e.detail,evidence=core.selectedSpeed(x,Date.now());receive('motion',x);const next=evidence?.motion==='stationary';stationaryAt=next?evidence.at:null;clearReviewTimer();if(next){reviewTimer=win.setTimeout(()=>{stationary=false;stationaryAt=null;reviewTimer=null;render()},Math.max(1,5001-(Date.now()-evidence.at)))}if(next!==stationary){stationary=next;status.textContent='';render()}});
  section.addEventListener('toggle',render);panel.addEventListener('toggle',render);
  const reset=()=>{clearReviewTimer();stationary=false;stationaryAt=null;session.reset();status.textContent='';render()};
  doc.addEventListener('visibilitychange',()=>{reset();if(!doc.hidden){persistNotices();receive('network',win.navigator?.onLine)}});
  win.addEventListener('pagehide',reset);
  win.addEventListener('storage',e=>{if(e.key!==NOTICE_KEY)return;try{const saved=JSON.parse(e.newValue||'null');retainDevice=saved?.enabled===true;retainNotices.checked=retainDevice;inbox.restoreDevice(retainDevice?saved.rows:[]);drawInbox()}catch{retainDevice=false;retainNotices.checked=false;inbox.restoreDevice([]);drawInbox()}});
  win.addEventListener('tabloh-active-vehicle',()=>{inbox.clearVehicleContext();persistNotices();reset();drawInbox()});
  doc.addEventListener('tabloh-cockpit-blocked',reset);
  if(win.MutationObserver&&doc.body)new win.MutationObserver(render).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  receive('network',win.navigator?.onLine);render();
 }
 return Object.freeze({normalize,defaults,createSession,mount,normalizeHistory,createNoticeInbox,normalizeDeviceNotices,additionalTemplates,ruleConditions,reviewTarget,openReview,conditionsForRule});
});
