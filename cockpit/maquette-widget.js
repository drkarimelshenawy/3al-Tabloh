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
const paints=Object.freeze([
 ['#f2f2f0','أبيض','White','white'],
 ['#0f3d7a','أزرق','Blue','blue'],
 ['#b3121a','أحمر','Red','red'],
 ['#2f6b3f','أخضر','Green','green'],
 ['#1b1c1f','أسود','Black','black']
].map(Object.freeze));
function paintPicker(document,ar){
 const select=document.createElement('select');
 select.className='maquette-paint-picker';
 select.setAttribute('aria-label',ar?'لون الماكيت':'Model paint color');
 for(const [color,name,en] of [['','لون الماكيت الأصلي','Original paint'],...paints]){
  const choice=document.createElement('option');choice.value=color;choice.textContent=ar?name:en;select.append(choice);
 }
 return select;
}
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
function render(node,value,paint){
 const chosen=data(value),swatch=paints.find(row=>row[0]===paint);
 const key=chosen.shape+'-'+chosen.view+':'+(swatch?.[0]||'');
 if(rendered.get(node)?.key===key)return;
 const stamp={key};
 const document=node.ownerDocument;
 rendered.set(node,stamp);
 if(swatch)node.dataset.maquettePaint=swatch[0];else delete node.dataset.maquettePaint;
 node.classList.add('maquette-widget');
 node.dataset.maquetteVariant=chosen.shape+'-'+chosen.view;
 node.setAttribute('aria-hidden','true');
 const vector=document.createElementNS('http://www.w3.org/2000/svg','svg');
 vector.setAttribute('preserveAspectRatio','xMidYMid meet');
 vector.setAttribute('focusable','false');
 root.TablohStudioRender?.vectorVehicle(vector,{vehicle:chosen.vector,color:swatch?.[3]||'silver',view:chosen.view},{});
 node.replaceChildren(vector);
 if(chosen.view!=='side')return;
 const file='assets/garaj/previews/'+chosen.shape+'-'+(swatch?.[0]||'#f2f2f0').slice(1)+'.webp';
 const bitmap=document.createElement('img');bitmap.alt='';bitmap.decoding='async';bitmap.draggable=false;
 bitmap.addEventListener('load',()=>{if(rendered.get(node)===stamp)node.replaceChildren(bitmap);},{once:true});
 if(root.TablohCompactGaraj?.url){
  // Android ships these previews in its existing local, lossless Garage payload.
  // A missing/corrupt resource leaves the project-original vector visible.
  Promise.resolve().then(()=>root.TablohCompactGaraj.url(file)).then(src=>{
   if(rendered.get(node)===stamp)bitmap.src=src;
  }).catch(()=>{});
 }else if(source){
  bitmap.src=new URL('../'+file,source).href;
 }
}
const api=Object.freeze({variants,defaultVariant,picker,paintPicker,paints,render});
if(typeof module==='object'&&module.exports)module.exports=api;
if(root.document)root.TablohMaquetteWidget=api;
})(globalThis);
