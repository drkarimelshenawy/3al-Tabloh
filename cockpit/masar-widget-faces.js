/* Visual presentation only. Call updateSpeed from the cockpit's existing verified speed path. */
(function(root){
 'use strict';
 const memory=new WeakMap(), top=160;
 function get(host){
  if(!memory.has(host))memory.set(host,{fill:null,scale:null,kmh:null,source:null});
  return memory.get(host);
 }
 function paint(host,state){
  if(!state.scale)return;
  state.scale.style.setProperty('--masar-speed-fill',100*Math.min(top,state.kmh??0)/top+'%');
  if(state.source)host.dataset.masarSource=state.source;
  else delete host.dataset.masarSource;
 }
 function speed(host,enabled){
  if(!host)return;
  const state=memory.get(host)|| (enabled?get(host):null);
  if(!state)return;
  if(!enabled){
   state.scale?.remove();state.scale=null;
   delete host.dataset.masarSpeed;delete host.dataset.masarSource;
   return;
  }
  if(!state.scale){
   const bar=host.ownerDocument.createElement('span');
   bar.className='masar-speed-scale';bar.setAttribute('aria-hidden','true');
   host.append(bar);state.scale=bar;
  }
  host.dataset.masarSpeed='true';paint(host,state);
 }
 function updateSpeed(host,kmh,source){
  if(!host)return;
  const state=get(host),valid=['gps','obd'].includes(source)&&Number.isFinite(kmh)&&kmh>=0&&kmh<=360;
  state.kmh=valid?kmh:null;state.source=valid?source:null;paint(host,state);
 }
 const api=Object.freeze({speed,updateSpeed});
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root.document)root.TablohMasarWidget=api;
})(globalThis);
