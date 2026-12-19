/* A decorative widget: only existing local cutout assets; never select a Garage vehicle. */
(function(root){
'use strict';
const shapes=Object.freeze([
 ['sedan','سيدان','Sedan','sedan'],['hatchback','هاتشباك','Hatchback','hatchback'],
 ['suv','دفع رباعي','SUV','suv'],['crossover','كروس أوفر','Crossover','suv'],
 ['pickup','بيك أب','Pickup','pickup'],['microbus','ميكروباص','Microbus','van'],
 ['motorcycle','موتوسيكل','Motorcycle','motorcycle'],['scooter','سكوتر','Scooter','scooter']
].map(Object.freeze));
const views=Object.freeze([
 ['side','جانبي','Side'],['front','أمامي','Front'],['rear','خلفي','Rear'],['top','علوي','Top']
].map(Object.freeze));
const choices=new Map(shapes.flatMap(([shape,, ,vector])=>views
 .filter(([view])=>!(view==='top'&&['scooter','motorcycle'].includes(shape)))
 .map(([view])=>[shape+'-'+view,{shape,view,vector}])));
const defaultVariant='sedan-side';
const variants=Object.freeze(['theme',...choices.keys()]);
const rendered=new WeakMap();
const source=root.document?.currentScript?.src;
function data(value){return choices.get(value)||choices.get(defaultVariant)}
function picker(document,ar){
 const select=document.createElement('select');
 select.className='maquette-widget-picker';select.hidden=true;
 select.setAttribute('aria-label',ar?'شكل وزاوية الماكيت':'Model shape and angle');
 for(const [shape,name,en] of shapes){
  const group=document.createElement('optgroup');group.label=ar?name:en;
  for(const [view,label,english] of views){
   const value=shape+'-'+view;if(!choices.has(value))continue;
   const option=document.createElement('option');option.value=value;
   option.textContent=(ar?name:en)+' · '+(ar?label:english);group.append(option);
  }
  select.append(group);
 }
 return select;
}
function render(node,value){
 const chosen=data(value);
 if(rendered.get(node)===chosen)return;
 const document=node.ownerDocument;
 rendered.set(node,chosen);
 node.classList.add('maquette-widget');
 node.dataset.maquetteVariant=chosen.shape+'-'+chosen.view;
 node.setAttribute('aria-hidden','true');
 const vector=document.createElementNS('http://www.w3.org/2000/svg','svg');
 vector.setAttribute('preserveAspectRatio','xMidYMid meet');
 vector.setAttribute('focusable','false');
 root.TablohStudioRender?.vectorVehicle(vector,{vehicle:chosen.vector,color:'silver',view:chosen.view},{});
 node.replaceChildren(vector);
 if(chosen.view!=='side')return;
 const file='assets/garaj/previews/'+chosen.shape+'-f2f2f0.webp';
 const bitmap=document.createElement('img');bitmap.alt='';bitmap.decoding='async';bitmap.draggable=false;
 bitmap.addEventListener('load',()=>{if(rendered.get(node)===chosen)node.replaceChildren(bitmap);},{once:true});
 if(root.TablohCompactGaraj?.url){
  // Android ships these previews in its existing local, lossless Garage payload.
  // A missing/corrupt resource leaves the project-original vector visible.
  Promise.resolve().then(()=>root.TablohCompactGaraj.url(file)).then(src=>{
   if(rendered.get(node)===chosen)bitmap.src=src;
  }).catch(()=>{});
 }else if(source){
  bitmap.src=new URL('../'+file,source).href;
 }
}
const api=Object.freeze({variants,defaultVariant,picker,render});
if(typeof module==='object'&&module.exports)module.exports=api;
if(root.document)root.TablohMaquetteWidget=api;
})(globalThis);
