/* Two explicit camera modes, sharing the existing GPS heading. No new sensor. */
(function(root){'use strict';
 const KEY='3al-tabloh:map-orientation:v1',EVENT='tabloh-map-orientation';
 const valid=value=>Number.isFinite(value)&&value>=0&&value<360;
 const options=Object.freeze({rotate:true,dragRotate:false,touchRotate:false,shiftKeyRotate:false,preventPageGestures:false});
 const preference=()=>{try{const value=root.localStorage.getItem(KEY);return value==='heading'||value==='north'?value:'auto'}catch{return 'auto'}};
 let preferenceMode=preference();
 function mount(map,container,say,canToggle){
  if(typeof map.setHeading!=='function'||typeof map.setBearing!=='function')return null;
  const doc=container.ownerDocument,button=doc.createElement('button'),needle=doc.createElement('span');
  button.type='button';button.className='tabloh-map-compass leaflet-control';
  needle.className='tabloh-map-compass-needle';needle.setAttribute('aria-hidden','true');button.append(needle);
  let heading=null,lastMode=null,lastHeading=null,guiding=false,suspended=false,exploring=false;
  const mode=()=>preferenceMode==='auto'?(guiding?'heading':'north'):preferenceMode;
  function label(){
   const modeNow=mode();
   const active=modeNow==='heading'&&valid(heading),waiting=modeNow==='heading'&&!active;
   button.dataset.orientation=active?'heading':waiting?'waiting':'north';
   button.setAttribute('aria-pressed',String(modeNow==='heading'));
   button.title=active?say('اتجاه السير لأعلى. اضغط للشمال.','Direction of travel up. Tap for north.'):
    waiting?say('اتجاه السير: في انتظار قراءة موثوقة.','Heading-up: waiting for a reliable heading.'):
    say('الشمال لأعلى. اضغط لاتجاه السير.','North up. Tap for direction of travel.');
   button.setAttribute('aria-label',button.title);
   button.disabled=typeof canToggle==='function'&&!canToggle();
  }
  function apply(){
   if(suspended||exploring)return;
   label();
   const modeNow=mode();
   if(lastMode===modeNow&&lastHeading===heading)return;
   const wasHeading=lastMode==='heading'&&valid(lastHeading);
   lastMode=modeNow;lastHeading=heading;
   if(modeNow==='heading'&&valid(heading)){
    if(root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){map.stopHeadingUp();map.setBearing(-heading)}
    else map.setHeading(heading,{ease:.25,deadzone:1.2});
   }else if(modeNow==='north'||!guiding){
    if(!wasHeading&&!map.getBearing())return;
    map.stopHeadingUp();map.setBearing(0);
   }
  }
  const rotate=()=>{needle.style.transform='rotate('+map.getBearing()+'deg)';};
  button.addEventListener('pointerdown',e=>e.stopPropagation());
  button.addEventListener('dblclick',e=>e.stopPropagation());
  button.addEventListener('keydown',e=>e.stopPropagation());
  button.onclick=e=>{e.stopPropagation();if(button.disabled||(typeof canToggle==='function'&&!canToggle()))return;preferenceMode=mode()==='north'?'heading':'north';try{root.localStorage.setItem(KEY,preferenceMode)}catch{}root.dispatchEvent(new Event(EVENT))};
  root.addEventListener(EVENT,apply);map.on('rotate',rotate);container.append(button);apply();rotate();
  return {
   update(value){heading=valid(value)?value:null;apply()},
   setGuidance(value){guiding=value===true;apply()},
   setSuspended(value){
    if(suspended===value)return;
    suspended=value;
    if(suspended){map.stopHeadingUp();return}
    lastMode=null;lastHeading=null;apply();
   },
   setExploring(value){
    if(exploring===value)return;
    exploring=value;
    if(exploring){map.stopHeadingUp();return}
    lastMode=null;lastHeading=null;apply();
   },
   followsHeading:()=>mode()==='heading',
   refresh:label,
   destroy(){root.removeEventListener(EVENT,apply);map.off('rotate',rotate);map.stopHeadingUp();button.remove()}
  };
 }
 const api=Object.freeze({mount,options,valid});
 root.TablohMapHeading=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
