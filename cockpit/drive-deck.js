/* Hybrid deck: a view over the existing services. No sensor startup or persisted state. */
(function(root){
 'use strict';
 const extraNames={maintenance:['الصيانة','Maintenance'],prayer:['الصلاة','Prayer'],weather:['الطقس','Weather']};
 function resolveDeckChoice(requested,{locked=false,safety=false,parked=false,available=[],extraAvailable=[]}={}){
  if(locked||safety)return 'navigation';
  if(Object.hasOwn(extraNames,requested))return parked&&extraAvailable.includes(requested)?requested:'navigation';
  return available.includes(requested)?requested:'navigation';
 }
 if(typeof module==='object'&&module.exports){module.exports={resolveDeckChoice,extraNames};return}
 const doc=root.document;
 const {designs,face,update}=root.TablohSignatureDials;
 let stage,rail,more,panels,theme,custom,active='navigation',last=null,locked=false,buttons=[],temporary=null;
 const parked=()=>root.TablohCockpitLayout?.canEdit?.()===true;
 const extras=()=>Object.keys(extraNames).filter(id=>typeof root.TablohAutoHomeCards?.[id]==='function');
 function reset(){last=null;draw()}
 function draw(){
  if(!stage?.hasAttribute('data-deck')||!custom)return;
  const el=stage.querySelector('.deck-face');if(!el)return;
  update(el,last)
 }
 function removeTemporary(){if(!temporary)return;const old=temporary;temporary=null;try{old.stop?.()}catch{}finally{old.card.remove()}}
 function mountTemporary(id){
  if(temporary?.id===id)return true;
  removeTemporary();const factory=root.TablohAutoHomeCards?.[id];if(typeof factory!=='function')return false;
  const card=doc.createElement('article');card.className='auto-surface deck-temporary-card';card.dataset.deckTemporary=id;
  // No new location request and no active polling for a decorative preview.
  card.addEventListener('click',e=>{if(!parked()&&e.target.closest?.('a,button')){e.preventDefault();e.stopImmediatePropagation()}},true);
  stage.append(card);
  try{temporary={id,card,stop:factory(card,id==='weather'?{passive:true}:id==='prayer'?{locationOnly:true}:undefined)};return true}catch{card.remove();return false}
 }
 function choose(id){
  if(!stage?.hasAttribute('data-deck')||!panels)return;
  const safety=doc.body.dataset.drivingSafety==='active',extraAvailable=extras(),canPark=parked();
  active=resolveDeckChoice(id,{locked,safety,parked:canPark,available:Object.keys(panels).filter(name=>panels[name].length),extraAvailable});
  if(Object.hasOwn(extraNames,active)){if(!mountTemporary(active))active='navigation'}else removeTemporary();
  stage.dataset.deck=active;
  const cue=stage.querySelector('.pro-drive-instruction');
  stage.toggleAttribute('data-deck-guiding',!!(locked&&cue&&!cue.hidden&&cue.dataset.phase!=='idle'));
  for(const [name,list] of Object.entries(panels))for(const node of list)node.toggleAttribute('data-deck-off',name!==active);
  for(const b of buttons){b.disabled=b.dataset.panel!=='navigation'&&(locked||safety||!panels[b.dataset.panel].length);b.setAttribute('aria-pressed',String(b.dataset.panel===active))}
  if(more){more.disabled=locked||safety||!canPark||!extraAvailable.length;for(const option of more.options)if(option.value)option.disabled=!extraAvailable.includes(option.value);more.value=Object.hasOwn(extraNames,active)?active:''}
 }
 function mount(host,nodes,design,enabled,useFace){
  if(!enabled||!designs.includes(design)){
   if(stage){
    removeTemporary();rail.remove();stage.removeAttribute('data-deck');
    for(const node of stage.querySelectorAll('[data-deck-off],[data-deck-dial]')){node.removeAttribute('data-deck-off');node.removeAttribute('data-deck-dial')}
    stage.querySelector('.deck-face')?.remove();stage.removeAttribute('data-deck-guiding');stage=null;active='navigation';buttons=[];more=null;
   }
   return
  }
  if(!stage){
   stage=host;rail=doc.createElement('div');rail.className='deck-switch';
   const ar=doc.documentElement.lang.startsWith('ar');
   for(const [name,arabic,english] of [['navigation','الملاحة','Map'],['media','الميديا','Media'],['trip','الرحلة','Trip'],['obd','القراءات','Sensors']]){
    const button=doc.createElement('button');button.type='button';button.dataset.panel=name;button.textContent=ar?arabic:english;button.onclick=()=>choose(name);buttons.push(button);rail.append(button)
   }
   more=doc.createElement('select');more.className='deck-more';more.setAttribute('aria-label',ar?'بطاقات إضافية عند التوقف':'More cards while parked');
   for(const [value,label] of [['',ar?'المزيد':'More'],...Object.entries(extraNames).map(([key,names])=>[key,names[ar?0:1]])]){const option=doc.createElement('option');option.value=value;option.textContent=label;more.append(option)}
   more.onchange=()=>choose(more.value||'navigation');rail.append(more);
   stage.append(rail);stage.dataset.deck='navigation'
  }
  panels={navigation:[nodes.navigation],media:[nodes.media],trip:[nodes.vehicle,nodes.wideTrip,nodes.narrowTrip],obd:[nodes.obd]};
  for(const key in panels)panels[key]=panels[key].filter(node=>node&&!node.hidden&&!node.hasAttribute('data-pro-suppressed'));
  theme=design;custom=useFace;
  const dial=nodes.speed?.querySelector('.dial');
  if(dial){dial.toggleAttribute('data-deck-dial',custom);if(custom)face(dial,theme);else dial.querySelector('.deck-face')?.remove()}
  choose(active);draw()
 }
 root.TablohDriveDeck={mount};
 root.addEventListener('tabloh-speed',e=>{last=doc.hidden?null:e.detail;draw()});
 root.addEventListener('tabloh-active-vehicle',reset);
 root.addEventListener('pagehide',()=>{if(temporary){removeTemporary();active='navigation';choose(active)}reset()});
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){if(temporary)choose('navigation');reset()}else choose(active)});
 doc.addEventListener('tabloh-pro-layout-editability',()=>choose(active));
 root.addEventListener('tabloh-drive-navigation-summary',e=>{
  locked=e.detail?.guiding===true||['guidance','waiting','rerouting','guiding'].includes(e.detail?.phase);choose(active);queueMicrotask(()=>choose(active))
 });
 new MutationObserver(()=>choose(active)).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']})
})(typeof window==='undefined'?globalThis:window);
