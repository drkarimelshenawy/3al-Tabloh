/* Standalone illustration for the same local gauge faces used by AutoHome. */
(function(root){
'use strict';
const aliases=Object.freeze({
 ring:'light-arc',analog:'pro-classic',motorcycle:'pit-lane',dual:'apex-gt',hud:'blue-hud',
 'luxury-analog':'road-sport','retro-analog':'pro-sport',classic:'pro-classic',hybrid:'apex-gt',
 'legacy-digital':'digital'
});
const families=Object.freeze({theme:'theme',linear:'linear','sport-bar':'linear',digital:'digital','pro-digital':'digital',
 'legacy-digital':'digital',minimal:'minimal','pro-minimal':'minimal'});
const artId=id=>Object.hasOwn(aliases,id)?aliases[id]:id;
const face=id=>({id:artId(id),kind:Object.hasOwn(families,id)?families[id]:'art'});
const sampleValue=64;
function render(host,appearance,{visible=true}={}){
 if(!host||!appearance)return;
 const doc=host.ownerDocument,ar=doc.documentElement.lang.startsWith('ar');
 const gauge=appearance.gauge||'theme',kind=face(gauge).kind;
 const key=JSON.stringify([appearance.theme,gauge,appearance.digits,appearance.display,appearance.variant,ar,visible]);
 if(host.dataset.speedSampleKey===key)return;
 host.dataset.speedSampleKey=key;
 const tokens=root.TablohDesignStudio?.resolve(appearance,root.matchMedia?.('(prefers-color-scheme: dark)').matches);
 if(tokens)for(const [css,value] of [['ink',tokens.ink],['surface',tokens.surface],['accent',tokens.accent]])host.style.setProperty('--sample-'+css,value);
 const figure=doc.createElement('div');figure.className='speed-face-specimen';figure.dataset.face=gauge;figure.dataset.kind=kind;
 figure.dataset.context=appearance.theme;
 const label=doc.createElement('figcaption');label.className='speed-face-specimen-label';
 label.textContent=ar?'مثال توضيحي · مش قراءة حقيقية':'Illustration · not a live reading';
 const value=doc.createElement('strong'),unit=doc.createElement('small');
 value.textContent=new Intl.NumberFormat(ar?'ar-EG':'en',{numberingSystem:ar&&appearance.digits==='arabic'?'arab':'latn'}).format(sampleValue);
 unit.textContent=ar?'كم/س':'km/h';
 const reading=doc.createElement('div');reading.className='speed-face-specimen-reading';
 reading.append(value,unit);figure.append(reading);
 if(kind==='art'){
  const live=root.TablohApprovedSpeedometers?.mountLive(face(gauge).id,figure);
  live?.setSpeed(sampleValue);
 }else if(kind==='linear'||kind==='theme'&&appearance.theme==='masar'){
  const bar=doc.createElement('span');bar.className='speed-face-specimen-band';bar.setAttribute('aria-hidden','true');
  bar.style.setProperty('--reading',kind==='theme'?'40%':'32%');figure.append(bar);
 }
 host.replaceChildren(figure,label);
 if(!visible){
  const tip=doc.createElement('small');tip.className='speed-face-specimen-tip';
  tip.textContent=ar?'أضف ويدجت عداد السرعة من تعديل اللوحة عشان يظهر في التوزيع.':'Add the speedometer widget in board editing to show it in this layout.';
  host.append(tip);
 }
}
const api=Object.freeze({face,render});
if(typeof module==='object'&&module.exports)module.exports=api;
if(root.document)root.TablohSpeedFacePreview=api;
})(globalThis);
