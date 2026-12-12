/* Independent levels for our own streams (spec 24): music, guidance, adhan and
   alerts each keep their own level. They are applied to our own audio only; the
   phone's media stream stays with the phone's own volume keys. */
(function(root){'use strict';
 const KEY='3al-tabloh:media-levels:v1';
 const STREAMS=['music','guidance','adhan','alerts'];
 const DEFAULT=Object.freeze({music:70,guidance:80,adhan:90,alerts:100});
 const L=(value,en)=>value[en?'en':'ar'];
 const clamp=value=>Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):null;
 function normalize(value){
  const out={...DEFAULT};
  if(value&&typeof value==='object')for(const name of STREAMS){const level=clamp(value[name]);if(level!==null)out[name]=level}
  return out;
 }
 function setLevel(levels,name,value){
  if(!STREAMS.includes(name))return normalize(levels);
  const level=clamp(value);
  if(level===null)return normalize(levels);
  return {...normalize(levels),[name]:level};
 }
 /* Only our own players are touched. Anything that is not ours is left alone. */
 function apply(levels,players={}){
  const next=normalize(levels),applied=[];
  for(const name of STREAMS){
   const player=players[name];
   if(!player||player.ours!==true)continue;
   if(typeof player.setVolume==='function'){try{player.setVolume(next[name]/100)}catch{}applied.push(name)}
  }
  return {levels:next,applied,systemStream:{ar:'مستوى صوت النظام مش بنلمسه، بتاعك انت.',en:'The system stream is left to you and your volume keys.'}};
 }
 // Our own audio only: the media element we own, and the guidance voice.
 function voiceVolume(levels){return normalize(levels).guidance/100}
 function bindPlayers(levels,targets={}){
  const next=normalize(levels),applied=[];
  for(const [name,element] of Object.entries(targets||{})){
   if(!element||typeof element!=='object'||next[name]===undefined)continue;
   try{element.volume=next[name]/100;applied.push(name)}catch{}
  }
  return {applied,levels:next};
 }
 function read(store){
  try{return normalize(JSON.parse(store?.getItem(KEY)||'null'))}catch{return normalize(null)}
 }
 function rows(lang='ar'){const en=lang==='en';return STREAMS.map(name=>({name,label:L({music:{ar:'الموسيقى',en:'Music'},guidance:{ar:'الإرشاد',en:'Guidance'},adhan:{ar:'الأذان',en:'Adhan'},alerts:{ar:'التنبيهات',en:'Alerts'}}[name],en)}))}
 const api={KEY,STREAMS,DEFAULT,normalize,setLevel,apply,rows,voiceVolume,bindPlayers,read};
 root.TablohMediaLevels=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 let musicFactor=1;
 function applyMusic(levels){const player=doc.getElementById('mediaPlayer');if(player)player.volume=normalize(levels).music/100*musicFactor}
 function setMusicFactor(factor){if(Number.isFinite(factor)){musicFactor=Math.max(0,Math.min(1,factor));applyMusic(read(root.localStorage))}}
 root.TablohMediaLevels={...api,setMusicFactor};
 function write(levels){try{root.localStorage?.setItem(KEY,JSON.stringify(normalize(levels)))}catch{}}
 function sync(){const levels=read(root.localStorage);applyMusic(levels);root.dispatchEvent(new CustomEvent('tabloh-media-levels-change',{detail:{levels}}));return levels}
 function render(){
  const host=doc.getElementById('media-levels');
  if(!host)return;
  const lang=doc.documentElement.lang==='en'?'en':'ar';
  let levels=read(root.localStorage);
  host.replaceChildren();
  host.append(node('p','obd-settings-note',L({ar:'مستويات لمحطاتنا إحنا بس. صوت الموبايل العام بيفضل بزرار الصوت بتاعك.',en:'Levels for our own streams only. The phone\'s own media stream stays with your volume keys.'},lang==='en')));
  for(const row of rows(lang)){
   const wrap=node('label','obd-field');
   wrap.style.cssText='display:grid;grid-template-columns:minmax(72px,auto) 1fr 3.5ch;gap:10px;align-items:center;margin-block:10px';
   wrap.append(node('span','obd-field-label',row.label));
   const input=node('input','obd-input');input.type='range';input.min='0';input.max='100';input.step='5';
   input.value=String(levels[row.name]);input.id='media-level-'+row.name;
   input.style.cssText='width:100%;min-width:0';
   input.setAttribute('aria-label',row.label);
   const value=node('output','obd-field-note',String(levels[row.name]));value.htmlFor=input.id;
   value.style.cssText='display:block;text-align:center;font-variant-numeric:tabular-nums';
   input.addEventListener('input',()=>{levels=setLevel(levels,row.name,Number(input.value));value.textContent=String(levels[row.name]);write(levels);sync()});
   wrap.append(input,value);host.append(wrap);
  }
 }
 doc.addEventListener('DOMContentLoaded',()=>{sync();render()});
 root.addEventListener('tabloh-media-levels-change',event=>{const levels=event.detail?.levels;if(levels)applyMusic(levels)});
})(typeof globalThis!=='undefined'?globalThis:this);
