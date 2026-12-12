/* Connection diagnostics (spec 44): what the session actually did, counted. Only
   recorded events are counted, and the technical summary carries the transport
   kind and the counters, never a host, a token or a reading. */
(function(root){'use strict';
 const KINDS=['ok','error','stopped','permission'];
 const validAt=at=>Number.isSafeInteger(at)&&at>0;
 function normalize(events){
  return (Array.isArray(events)?events:[]).filter(event=>event&&validAt(event.at)&&KINDS.includes(event.kind));
 }
 function summarize({transport=null,permission=null,events=[]}={}){
  const rows=normalize(events);
  const count=kind=>rows.filter(event=>event.kind===kind).length;
  const last=kinds=>rows.filter(event=>kinds.includes(event.kind)).sort((a,b)=>b.at-a.at)[0]||null;
  const lastError=last(['error']),lastStop=last(['stopped']);
  return {transport:typeof transport==='string'&&/^(wifi|classic|ble|usb)$/.test(transport)?transport:null,
   permission:['granted','denied','prompt','unsupported'].includes(permission)?permission:'unknown',
   ok:count('ok'),error:count('error'),
   lastError:lastError?{at:lastError.at,code:typeof lastError.code==='string'?lastError.code.slice(0,40):'unknown'}:null,
   lastStop:lastStop?{at:lastStop.at,reason:typeof lastStop.reason==='string'?lastStop.reason.slice(0,40):'unknown'}:null};
 }
 function technicalSummary(view,lang='ar'){
  const en=lang==='en';
  if(!view)return '';
  return [en?'OBD connection summary':'ملخص اتصال OBD',
   (en?'Transport: ':'النقل: ')+(view.transport||(en?'not set':'غير محدد')),
   (en?'Permission: ':'الصلاحية: ')+view.permission,
   (en?'Successful requests: ':'طلبات ناجحة: ')+view.ok,
   (en?'Failed requests: ':'طلبات فاشلة: ')+view.error,
   (en?'Last error: ':'آخر خطأ: ')+(view.lastError?view.lastError.code+' @ '+new Date(view.lastError.at).toISOString():(en?'none':'لا يوجد')),
   (en?'Last stop: ':'آخر إيقاف: ')+(view.lastStop?view.lastStop.reason+' @ '+new Date(view.lastStop.at).toISOString():(en?'none':'لا يوجد')),
   en?'No host, token or reading is included.':'لا يحتوي على عنوان محوّل ولا رمز ولا قراءة.'].join('\n');
 }
 const api={summarize,technicalSummary,normalize};
 root.TablohConnectionDiagnostics=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={transport:null,permission:null,events:[]};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function render(){
  const host=doc.getElementById('obd-connection-diagnostics');
  if(!host)return;
  const view=summarize(state),lang=doc.documentElement.lang==='en'?'en':'ar';
  host.replaceChildren();
  const line=node('p','obd-settings-note',say('النقل: ','Transport: ')+(view.transport||say('غير محدد','not set'))+' · '+say('الصلاحية: ','Permission: ')+view.permission);
  line.id='obd-connection-diagnostics-state';line.setAttribute('role','status');
  host.append(line);
  const list=node('ul','obd-alert-list');
  const rows=[[say('طلبات ناجحة','Successful requests'),String(view.ok)],[say('طلبات فاشلة','Failed requests'),String(view.error)],
   [say('آخر خطأ','Last error'),view.lastError?view.lastError.code+' · '+new Date(view.lastError.at).toLocaleTimeString(lang):say('لا يوجد','none')],
   [say('آخر إيقاف للفحص','Last scan stop'),view.lastStop?view.lastStop.reason+' · '+new Date(view.lastStop.at).toLocaleTimeString(lang):say('لا يوجد','none')]];
  for(const [label,value] of rows){
   const item=node('li','obd-alert-row');
   const head=node('div','obd-alert-head');
   head.append(node('span','obd-alert-chip',label),node('strong','',value));
   item.append(head);list.append(item);
  }
  host.append(list);
  const copy=node('button','obd-button obd-quiet',say('انسخ ملخص تقني','Copy technical summary'));
  copy.type='button';copy.id='obd-connection-diagnostics-copy';
  copy.addEventListener('click',async()=>{
   try{await root.navigator.clipboard.writeText(technicalSummary(view,lang));line.textContent=say('تم نسخ الملخص.','Summary copied.')}
   catch{line.textContent=say('النسخ غير متاح هنا.','Copy is unavailable here.')}
  });
  host.append(copy);
 }
 doc.addEventListener('DOMContentLoaded',()=>{
  render();
  const transport=doc.getElementById('obdTransport');
  if(transport){state.transport=transport.value;transport.addEventListener('change',()=>{state.transport=transport.value;render()})}
 });
 root.addEventListener('tabloh-obd-scan-event',event=>{
  const detail=event.detail||{};
  state.events=[...state.events,{kind:detail.kind,at:detail.at??Date.now(),code:detail.code,reason:detail.reason}].slice(-200);
  if(detail.permission)state.permission=detail.permission;
  render();
 });
})(typeof globalThis!=='undefined'?globalThis:this);
