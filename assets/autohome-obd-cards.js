/* AutoHome OBD cards: vehicle health, the last OBD scan and the battery reading,
   built only from what the per-vehicle store already holds. A card with nothing
   recorded says so instead of showing a zero that looks like a measurement. */
(function(root){'use strict';
 const validAt=at=>Number.isSafeInteger(at)&&at>0;
 function cardData({report=null,alerts=[],voltage=null,lang='ar'}={}){
  const en=lang==='en';
  const monitors=Array.isArray(report?.readiness?.monitors)?report.readiness.monitors:[];
  const complete=monitors.filter(monitor=>monitor.complete===true).length;
  const codes=[...new Set(['storedDtc','pendingDtc','permanentDtc'].flatMap(key=>Array.isArray(report?.[key])?report[key]:[]))].sort();
  const health=!report?{state:'empty',text:en?'No inspection yet':'مفيش فحص لسه'}
   :report.storedDtc?.length?{state:'attention',text:en?'Stored codes need inspection':'أكواد محفوظة تحتاج فحص'}
   :monitors.length?{state:complete===monitors.length?'ok':'follow',text:en?complete+' of '+monitors.length+' monitors complete':complete+' من '+monitors.length+' مراقب مكتمل'}
   :{state:'unknown',text:en?'Readiness not read':'الجاهزية غير مقروءة'};
  const obd=!report?{state:'empty',text:en?'No scan recorded':'مفيش فحص مسجّل',codes:[]}
   :{state:codes.length?'attention':'ok',text:(validAt(report.at)?new Date(report.at).toLocaleDateString(en?'en':'ar-EG'):'')+(codes.length?' · '+codes.slice(0,4).join(' '):' · '+(en?'no codes':'لا أكواد')),codes:codes.slice(0,6)};
  const volt=Number.isFinite(voltage)?voltage:null;
  const battery=volt===null?{state:'empty',text:en?'Not measured':'غير مقاس'}
   :{state:volt<11.5?'attention':'ok',text:volt.toFixed(1)+' V'};
  return {health,obd,battery,alerts:Array.isArray(alerts)?alerts.length:0};
 }
 function register(card){
  const doc=root.document,lang=doc.documentElement.lang==='en'?'en':'ar';
  const say=(ar,text)=>lang==='en'?text:ar;
  const make=(tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node};
  card.classList.add('ah-obd');
  const grid=make('div','ah-obd-grid');
  card.append(grid);
  const draw=(data)=>{
   grid.replaceChildren();
   const cards=[[say('صحة المركبة','Vehicle health'),data.health],[say('فحص OBD','OBD scan'),data.obd],[say('البطارية','Battery'),data.battery]];
   for(const [title,view] of cards){
    const box=make('div','ah-obd-card');
    box.dataset.state=view.state;
    box.append(make('span','ah-obd-title',title),make('strong','ah-obd-value',view.text));
    if(view.codes?.length)box.append(make('small','ah-obd-codes',view.codes.join(' ')));
    grid.append(box);
   }
  };
  const load=async()=>{
   const store=root.TablohObdProfiles;
   let report=null,alerts=[];
   if(typeof store?.current==='function'&&typeof store?.listInspections==='function'){
    try{
     const vehicleId=await store.current();
     const inspections=await store.listInspections(vehicleId);
     report=Array.isArray(inspections)&&inspections.length?inspections[0]:null;
     alerts=typeof store.listAlerts==='function'?await store.listAlerts(vehicleId):[];
    }catch{/* no active vehicle: the empty cards explain it */}
   }
   draw(cardData({report,alerts,voltage:Number.isFinite(root.TablohObdReadOnly?.lastVoltage)?root.TablohObdReadOnly.lastVoltage:null,lang}));
  };
  draw(cardData({lang}));
  void load();
  const onReading=()=>{void load()};
  root.addEventListener('tabloh-active-vehicle',onReading);
  root.addEventListener('tabloh-obd-scan-result',onReading);
  return {cleanup(){root.removeEventListener('tabloh-active-vehicle',onReading);root.removeEventListener('tabloh-obd-scan-result',onReading)}};
 }
 const api={cardData,register};
 root.TablohAutohomeObdCards=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root.document)(root.TablohAutoHomeCards||(root.TablohAutoHomeCards={})).obd=register;
})(typeof globalThis!=='undefined'?globalThis:this);
