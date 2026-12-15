/* Hybrid deck: a view over the existing services. No sensor startup or persisted state. */
(function(root){
 'use strict';
 const doc=root.document;
 const {designs,face,update}=root.TablohSignatureDials;
 let stage,rail,panels,theme,custom,active='navigation',last=null,locked=false,buttons=[];
 function reset(){
  last=null;draw()
 }
 function draw(){
  if(!stage?.hasAttribute('data-deck')||!custom)return;
  const el=stage.querySelector('.deck-face');if(!el)return;
  update(el,last)
 }
 function choose(id){
  if(!stage?.hasAttribute('data-deck'))return;
  active=locked||doc.body.dataset.drivingSafety==='active'?'navigation':id;
  if(!panels[active]?.length)active='navigation';
  stage.dataset.deck=active;
  const cue=stage.querySelector('.pro-drive-instruction');
  stage.toggleAttribute('data-deck-guiding',!!(locked&&cue&&!cue.hidden&&cue.dataset.phase!=='idle'));
  for(const [name,list] of Object.entries(panels))for(const node of list)
   node.toggleAttribute('data-deck-off',name!==active);
  for(const b of buttons){
   b.disabled=b.dataset.panel!=='navigation'&&(locked||doc.body.dataset.drivingSafety==='active'||!panels[b.dataset.panel].length);
   b.setAttribute('aria-pressed',String(b.dataset.panel===active))
  }
 }
 function mount(host,nodes,design,enabled,useFace){
  if(!enabled||!designs.includes(design)){
   if(stage){
    rail.remove();stage.removeAttribute('data-deck');
    for(const node of stage.querySelectorAll('[data-deck-off],[data-deck-dial]')){
     node.removeAttribute('data-deck-off');node.removeAttribute('data-deck-dial')
    }
    stage.querySelector('.deck-face')?.remove();stage.removeAttribute('data-deck-guiding');stage=null;active='navigation';buttons=[]
   }
   return
  }
  if(!stage){
   stage=host;rail=doc.createElement('div');rail.className='deck-switch';
   const ar=doc.documentElement.lang.startsWith('ar');
   for(const [name,arabic,english] of [['navigation','الملاحة','Map'],['media','الميديا','Media'],['trip','الرحلة','Trip'],['obd','القراءات','Sensors']]){
    const button=doc.createElement('button');button.type='button';button.dataset.panel=name;
    button.textContent=ar?arabic:english;button.onclick=()=>choose(name);
    buttons.push(button);rail.append(button)
   }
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
 // A history-cached page may remain visible while pagehide fires. Do not retain its last reading.
 root.addEventListener('pagehide',reset);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset()});
 root.addEventListener('tabloh-drive-navigation-summary',e=>{
  locked=e.detail?.guiding===true||['guidance','waiting','rerouting','guiding'].includes(e.detail?.phase);choose(active);queueMicrotask(()=>choose(active))
 });
 new MutationObserver(()=>choose(active)).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']})
})(window);
