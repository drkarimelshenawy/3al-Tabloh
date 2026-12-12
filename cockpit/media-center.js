/* Media Center screen (specs 07, 21, 22): sources, now playing, transport and
   queue. It reads the same session the smart-media controller already reads and
   drives the same buttons, so there is one controller and one truth. Anything the
   platform cannot give is named as unavailable instead of being faked. */
(function(root){'use strict';
 const L=(value,en)=>value[en?'en':'ar'];
 const clean=(value,limit=80)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,limit):'';
 function build({session=null,local=null,supported=false,queue=null,lang='ar'}={}){
  const en=lang==='en';
  const sources=[
   {id:'local',label:en?'Local file':'ملف محلي',state:local?.src?(local.paused?'paused':'playing'):'idle',
    note:local?.src?(en?'Playing from this device':'بيتشغّل من الجهاز ده'):(en?'No local file loaded':'مفيش ملف محلي محمّل')},
   {id:'apps',label:en?'Other app sessions':'جلسات تطبيقات تانية',state:session?'available':'idle',
    note:session?clean(session.packageName,60):(en?'No session reported by the system':'النظام مبلّغ عن أي جلسة')},
   {id:'bluetooth',label:en?'Bluetooth audio':'صوت البلوتوث',state:'unsupported',
    note:en?'Routed by the system, not a source here':'النظام بيتولى توجيهه، ومش مصدر هنا'},
   {id:'fm',label:en?'FM radio':'راديو FM',state:'unsupported',note:en?'Not supported':'غير مدعوم'}
  ];
  const nowPlaying=session?{title:clean(session.title)||(en?'Unknown title':'عنوان غير معروف'),
    artist:clean(session.artist)||(en?'Unknown artist':'فنان غير معروف'),
    app:clean(session.packageName,60)||'',playing:session.playing===true}
   :local?.src?{title:clean(local.name)||(en?'Local file':'ملف محلي'),artist:en?'On this device':'على الجهاز ده',app:'',playing:local.paused!==true}
   :null;
  const reason=supported?'':(en?'No native media control in this build':'مفيش تحكم أصلي في الوسائط في الإصدار ده');
  const transport=[
   {action:'previous',label:en?'Previous':'السابق',enabled:supported,reason},
   {action:'play',label:en?'Play or pause':'تشغيل أو إيقاف',enabled:supported||Boolean(local?.src),reason:supported||local?.src?'':reason},
   {action:'next',label:en?'Next':'التالي',enabled:supported,reason}
  ];
  const items=Array.isArray(queue)?queue.filter(entry=>entry&&typeof entry.title==='string'):[];
  return {sources,nowPlaying,transport,
   queue:{items,empty:!items.length,
    note:items.length?'':(en?'No queue source: the local player plays one file at a time and the system reports no queue.':'مفيش مصدر للطابور: المشغّل المحلي بيشغّل ملف واحد، والنظام مبلّغ عن أي طابور.')},
   empty:!nowPlaying};
 }
 const api={build};
 root.TablohMediaCenter=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 const lang=()=>doc.documentElement.lang==='en'?'en':'ar';
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function snapshot(){
  const player=doc.getElementById('mediaPlayer');
  const live=root.TablohIntegrationLive;
  const supported=Boolean(root.Capacitor?.isNativePlatform?.()&&root.TablohDriveNative?.plugin?.('TablohDrive')?.mediaSessions);
  const session=root.TablohMediaCenterSession||null;
  return build({session,local:player?.getAttribute('src')?{src:true,paused:player.paused,name:player.dataset.name||''}:null,supported,lang:lang()});
 }
 function render(){
  const host=doc.getElementById('media-center');
  if(!host)return;
  const view=snapshot();
  host.replaceChildren();
  const status=node('p','obd-settings-note',view.nowPlaying
   ?view.nowPlaying.title+' · '+view.nowPlaying.artist+(view.nowPlaying.app?' · '+view.nowPlaying.app:'')
   :say('مفيش حاجة شغالة دلوقتي.','Nothing is playing right now.'));
  status.id='media-center-state';status.setAttribute('role','status');
  host.append(status);
  const sources=node('ul','obd-alert-list');
  for(const source of view.sources){
   const item=node('li','obd-alert-row');item.dataset.kind=source.state==='unsupported'?'alert':'inspection';
   const head=node('div','obd-alert-head');
   head.append(node('span','obd-alert-chip',source.label),node('strong','',source.state));
   item.append(head,node('p','obd-alert-meta',source.note));
   sources.append(item);
  }
  host.append(node('h3','',''),sources);
  host.lastElementChild.textContent='';
  const transport=node('div','obd-report-type-controls');
  for(const control of view.transport){
   const button=node('button','obd-button obd-quiet',control.label);
   button.type='button';button.dataset.mediaTransport=control.action;
   button.disabled=!control.enabled;
   if(!control.enabled&&control.reason)button.title=control.reason;
   button.addEventListener('click',()=>{
    const target=doc.querySelector('[data-auto-action="'+(control.action==='play'?'play':control.action)+'"]');
    if(target){target.click();return}
    const player=doc.getElementById('mediaPlayer');
    if(control.action==='play'&&player){if(player.paused)void player.play().catch(()=>{});else player.pause()}
   });
   transport.append(button);
  }
  host.append(transport);
  if(!view.transport.some(control=>control.enabled))host.append(node('p','obd-settings-note',say('التحكم في الوسائط محتاج تطبيق أندرويد أصلي.','Media control needs the native Android build.')));
  const queue=node('div','');
  queue.append(node('p','obd-settings-note',view.queue.empty?view.queue.note:say('الطابور: ','Queue: ')+view.queue.items.length));
  host.append(queue);
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
 root.addEventListener('tabloh-media-session',event=>{root.TablohMediaCenterSession=event.detail||null;render()});
 root.addEventListener('pageshow',()=>{render()});
})(typeof globalThis!=='undefined'?globalThis:this);
