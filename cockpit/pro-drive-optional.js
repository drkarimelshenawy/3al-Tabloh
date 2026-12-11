/* Mount the existing vehicle, prayer and weather cards only when chosen. */
(function(root){
'use strict';
const doc=root.document;
if(!doc)return;
const names=['maintenance','prayer','weather'];
let stage=null,visible=[],mounted=new Map();
function sync(){
 if(doc.body?.dataset.runtime!=='drive')return;
 stage=doc.querySelector('.auto-stage');if(!stage)return;
 for(const id of names){
  const existing=mounted.get(id);
  if(!visible.includes(id)||doc.hidden){
   if(existing){existing.stop?.();existing.card.remove();mounted.delete(id)}
   continue;
  }
  if(existing)continue;
  const factory=root.TablohAutoHomeCards?.[id];
  if(typeof factory!=='function')continue;
  const card=doc.createElement('article');
  card.className='auto-surface pro-drive-optional';
  card.dataset.proZone=id;
  card.addEventListener('click',e=>{
   if(root.TablohCockpitLayout?.canEdit?.()===true)return;
   if(e.target.closest?.('a,button')){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  stage.append(card);
  try{mounted.set(id,{card,stop:factory(card)});}catch{card.remove();}
 }
}
doc.addEventListener('tabloh-pro-layout-changed',e=>{visible=e.detail?.layout==='legacy'?[]:e.detail?.visible||[];sync()});
doc.addEventListener('visibilitychange',sync);
root.addEventListener('pagehide',()=>{for(const value of mounted.values()){value.stop?.();value.card.remove()}mounted.clear();});
root.addEventListener('pageshow',sync);
})(typeof globalThis!=='undefined'?globalThis:this);
