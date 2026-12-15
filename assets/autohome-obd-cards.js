/* AutoHome OBD cards: vehicle health, the last OBD scan and the battery reading,
   built only from what the per-vehicle store already holds. A card with nothing
   recorded says so instead of showing a zero that looks like a measurement. */
(function(root){'use strict';
 const evidence=root.TablohObdProfiles||(typeof module==='object'&&module.exports?require('./obd-profile-store.js'):null);
 const validAt=at=>Number.isSafeInteger(at)&&at>0;
 function cardData({report=null,alerts=[],voltage=null,lang='ar'}={}){
  const en=lang==='en';
  const monitors=Array.isArray(report?.readiness?.monitors)?report.readiness.monitors:[];
  const complete=monitors.filter(monitor=>monitor.complete===true).length;
  const scan=evidence.summarizeInspection(report);
  const codes=scan.codes;
  const health=!report?{state:'empty',text:en?'No inspection yet':'مفيش فحص لسه'}
   :scan.state==='attention'?{state:'attention',text:en?'Last scan needs review':'آخر فحص يحتاج مراجعة'}
   :monitors.length?{state:complete===monitors.length&&scan.complete?'ok':'follow',text:en?complete+' of '+monitors.length+' monitors complete':complete+' من '+monitors.length+' مراقب مكتمل'}
   :{state:'unknown',text:en?'Readiness not read':'الجاهزية غير مقروءة'};
  const date=validAt(report?.at)?new Date(report.at).toLocaleDateString(en?'en':'ar-EG')+' · ':'';
  const message=codes.length?codes.slice(0,4).join(' '):scan.mil===true?(en?'Fault indicator was on':'لمبة الأعطال كانت مضاءة'):scan.complete?(en?'No codes observed':'لم تُرصد أكواد'):(en?'Incomplete inspection':'الفحص غير مكتمل');
  const obd=!report?{state:'empty',text:en?'No scan recorded':'مفيش فحص مسجّل',codes:[]}
   :{state:scan.state==='attention'?'attention':scan.complete?'ok':'unknown',text:date+message,codes:codes.slice(0,6)};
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
   const cards=[[say('صحة المركبة','Vehicle health'),data.health],[say('فحص OBD','OBD scan'),data.obd],[say('جهد وحدة التحكم','Control module voltage'),data.battery]];
   for(const [title,view] of cards){
    const box=make('div','ah-obd-card');
    box.dataset.state=view.state;
    box.append(make('span','ah-obd-title',title),make('strong','ah-obd-value',view.text));
    if(view.codes?.length)box.append(make('small','ah-obd-codes',view.codes.join(' ')));
    grid.append(box);
   }
  };
  let snapshot={},reading=null,timer;
  const drawCurrent=()=>draw(cardData({...snapshot,voltage:reading?.value??null,lang}));
  const clearLive=()=>{clearTimeout(timer);reading=null};
  const reader=evidence.createInspectionReader(root.TablohObdProfiles,next=>{
   if(next.vehicleId!==snapshot.vehicleId)clearLive();
   snapshot=next;drawCurrent();
  },{alerts:true});
  const switched=()=>{reader.invalidate();void reader.refresh()};
  const saved=event=>{if(!snapshot.vehicleId||event.detail?.vehicleId===snapshot.vehicleId)void reader.refresh()};
  const live=event=>{
   if(doc.hidden)return;
   const next=evidence.verifiedLiveVoltage(event.detail,snapshot.vehicleId);
   if(next?.at===reading?.at&&next?.value===reading?.value)return;
   clearLive();reading=next;drawCurrent();
   if(next)timer=setTimeout(()=>{clearLive();drawCurrent()},Math.max(1,next.at+evidence.voltageMaxAgeMs-Date.now()+1));
  };
  const hidden=()=>{if(doc.hidden){clearLive();drawCurrent()}};
  drawCurrent();void reader.refresh();
  root.addEventListener('tabloh-active-vehicle',switched);
  root.addEventListener('tabloh-obd-inspection-changed',saved);
  root.addEventListener('tabloh-obd-readings',live);
  doc.addEventListener('visibilitychange',hidden);
  return {cleanup(){
   reader.cancel();clearLive();
   root.removeEventListener('tabloh-active-vehicle',switched);
   root.removeEventListener('tabloh-obd-inspection-changed',saved);
   root.removeEventListener('tabloh-obd-readings',live);
   doc.removeEventListener('visibilitychange',hidden);
  }};

 }
 const api={cardData,register};
 root.TablohAutohomeObdCards=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root.document)(root.TablohAutoHomeCards||(root.TablohAutoHomeCards={})).obd=register;
})(typeof globalThis!=='undefined'?globalThis:this);
