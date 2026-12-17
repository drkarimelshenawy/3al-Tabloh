/* Mount the existing vehicle, prayer and weather cards only when chosen. */
(function(root){
'use strict';
const doc=root.document;
if(!doc)return;
const names=['maintenance','prayer','weather'];
let stage=null,visible=[],road=false,roadChoice=null,mounted=new Map();
function sync(){
 if(doc.body?.dataset.runtime!=='drive')return;
 stage=doc.querySelector('.auto-stage');if(!stage)return;
 const overridden=!road?root.TablohDriveThemeBoard?.optionalVisibility?.():null;
 const wanted=id=>road?roadChoice===id:(overridden??visible).includes(id);
 for(const id of names){
  const existing=mounted.get(id);
  if(!wanted(id)||doc.hidden||existing&&existing.road!==road){
   if(existing){existing.stop?.();existing.card.remove();mounted.delete(id)}
   if(!wanted(id)||doc.hidden)continue;
  }else if(existing)continue;
  const factory=root.TablohAutoHomeCards?.[id];
  if(typeof factory!=='function')continue;
  const card=doc.createElement('article');
  card.className='auto-surface pro-drive-optional';
  card.dataset.proZone=id;
  if(road){card.hidden=true;card.setAttribute('inert','');card.dataset.roadOwner=id;}
  card.addEventListener('click',e=>{
   if(root.TablohCockpitLayout?.canEdit?.()===true)return;
   if(e.target.closest?.('a,button')){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  stage.append(card);
  try{mounted.set(id,{card,road,stop:factory(card,road&&id==='prayer'?{locationOnly:true}:undefined)});}catch{card.remove();}
 }
}
doc.addEventListener('tabloh-pro-layout-changed',e=>{road=e.detail?.layout==='on-the-road';if(!road)roadChoice=null;visible=e.detail?.layout==='legacy'?[]:e.detail?.visible||[];sync()});
doc.addEventListener('tabloh-on-the-road-card',e=>{if(road){roadChoice=names.includes(e.detail?.id)&&e.detail.id!=='maintenance'?e.detail.id:null;sync();}});
doc.addEventListener('tabloh-drive-board-visibility',sync);
doc.addEventListener('visibilitychange',sync);
root.addEventListener('pagehide',()=>{for(const value of mounted.values()){value.stop?.();value.card.remove()}mounted.clear();});
root.addEventListener('pageshow',sync);
})(typeof globalThis!=='undefined'?globalThis:this);
