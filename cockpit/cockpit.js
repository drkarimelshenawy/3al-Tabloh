/* Original, isolated cockpit preview. Does not import MoCar code or access garage IndexedDB. */
(function(root){'use strict';
const KEY='3al-tabloh:cockpit:preferences:v1';
const SOURCE_THEMES=root.TablohMoCarThemes?.THEMES || (typeof module!=='undefined'?require('./mocar-themes.js').THEMES:[]);
const LAYOUTS=['panorama','focus','split','compact','retro','zen'];
const PALETTES=['midnight','ocean','emerald','amber','graphite','rose'];
const LINKS=[
 {id:'home',icon:'⌂',ar:'الرئيسية',en:'Home',href:'../index.html#/home'},
 {id:'garage',icon:'🚘',ar:'سياراتي',en:'My cars',href:'../index.html#/cars'},
 {id:'trips',icon:'↗',ar:'الرحلات',en:'Trips',href:'../trips/index.html'},
 {id:'diagnostics',icon:'◎',ar:'التشخيص',en:'Diagnostics',href:'../diagnostics/index.html'},
 {id:'roadside',icon:'✚',ar:'الطوارئ',en:'Roadside',href:'../roadside/index.html'},
 {id:'market',icon:'▦',ar:'دليل السيارات',en:'Car guide',href:'../egypt-market/index.html'}
];
const DEFAULT=Object.freeze({layout:'panorama',palette:'ocean',clock24:true,sourceTheme:'none',shortcuts:['home','garage','trips','diagnostics']});
const LABELS={
 panorama:['واسع','Wide'],focus:['العداد','Focus'],split:['مقسم','Split'],
 compact:['مدمج','Compact'],retro:['كلاسيكي','Classic'],zen:['هادئ','Zen'],
 midnight:['ليلي','Midnight'],ocean:['أزرق','Ocean'],emerald:['أخضر','Emerald'],
 amber:['ذهبي','Amber'],graphite:['رمادي','Graphite'],rose:['وردي','Rose']
};
const SAMPLES={midnight:'#b49aff',ocean:'#63d3ff',emerald:'#69e2b1',amber:'#ffd378',graphite:'#d6e0ed',rose:'#ff99c2'};
function normalize(value){
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 const shortcuts=[];const asked=Array.isArray(v.shortcuts)?v.shortcuts:[];
 for(const id of [...asked,...DEFAULT.shortcuts,...LINKS.map(l=>l.id)]){
  if(typeof id==='string'&&LINKS.some(l=>l.id===id)&&!shortcuts.includes(id))shortcuts.push(id);
  if(shortcuts.length===4)break;
 }
 return {layout:LAYOUTS.includes(v.layout)?v.layout:DEFAULT.layout,
  palette:PALETTES.includes(v.palette)?v.palette:DEFAULT.palette,
  clock24:typeof v.clock24==='boolean'?v.clock24:DEFAULT.clock24,
  sourceTheme:v.sourceTheme==='none'||SOURCE_THEMES.some(t=>t.id===v.sourceTheme)?v.sourceTheme:'none',shortcuts};
}
function read(storage){try{return normalize(JSON.parse(storage.getItem(KEY)||'null'))}catch{return normalize(null)}}
function save(storage,config){try{storage.setItem(KEY,JSON.stringify(normalize(config)));return true}catch{return false}}
function translate(ui,lang){ui.querySelectorAll('[data-ar][data-en]').forEach(el=>{el.textContent=el.getAttribute(lang==='en'?'data-en':'data-ar')});}
function init(){
 const doc=root.document;if(!doc||!doc.getElementById('cockpit'))return;
 let storage;try{storage=root.localStorage}catch{storage=null}
 let lang='ar';try{if(storage&&storage.getItem('3at-lang')==='en')lang='en'}catch{}
 doc.documentElement.lang=lang;doc.documentElement.dir=lang==='ar'?'rtl':'ltr';
 translate(doc,lang);
 let config=read(storage||{getItem:()=>null});const el=id=>doc.getElementById(id);
 const showTime=()=>{
  const now=new Date();el('time').textContent=new Intl.DateTimeFormat(lang==='ar'?'ar-EG':'en-GB',{
   hour:'2-digit',minute:'2-digit',hour12:!config.clock24
  }).format(now);
  el('today').textContent=new Intl.DateTimeFormat(lang==='ar'?'ar-EG':'en-GB',{
   weekday:'long',day:'numeric',month:'long'
  }).format(now);
  if(doc.body.dataset.runtime==='autohome')root.dispatchEvent(new CustomEvent('tabloh-cockpit-clock',{detail:{epoch:now.getTime(),originalText:el('time').textContent}}));
 };
 // The live stage shares only the clock/preferences read; no legacy widgets or listeners.
 if(doc.body.dataset.runtime){showTime();root.setInterval(showTime,30*1000);return}
 const status=txt=>{el('message').textContent=txt};
 const render=()=>{
  doc.body.dataset.layout=config.layout;doc.body.dataset.palette=config.palette;
  doc.body.dataset.sourceTheme=config.sourceTheme;
  el('clock24').checked=config.clock24;
  for(const [kind,choices] of [['layouts',LAYOUTS],['palettes',PALETTES]]){
   const where=el(kind);where.replaceChildren();
   for(const key of choices){
    const button=doc.createElement('button');button.type='button';button.className='choice';
    button.setAttribute('aria-pressed',String(kind==='layouts'?config.layout===key:config.palette===key));
    if(kind==='palettes'){
     const swatch=doc.createElement('span');swatch.className='swatch';
     swatch.style.setProperty('--sample',SAMPLES[key]);button.append(swatch);
    }
    button.append(doc.createTextNode(LABELS[key][lang==='ar'?0:1]));
    button.addEventListener('click',()=>{config[kind==='layouts'?'layout':'palette']=key;changed()});
    where.append(button);
   }
  }
  const themeChoices=el('sourceThemes');themeChoices.replaceChildren();
  for(const theme of [{id:'none',ar:'بدون ثيم MoCar',en:'Original cockpit',index:-1},...SOURCE_THEMES]){
    const button=doc.createElement('button');button.type='button';button.className='source-theme-card';
    button.setAttribute('aria-pressed',String(config.sourceTheme===theme.id));
    const image=doc.createElement('span');image.className='source-theme-picture';
    if(theme.index>=0)image.style.setProperty('--preview-position',
      (theme.index%2===0?'0%':'100%')+' '+(Math.floor(theme.index/2)*50)+'%');
    const label=doc.createElement('span');label.textContent=theme[lang];
    button.append(image,label);
    button.addEventListener('click',()=>{config.sourceTheme=theme.id;changed()});
    themeChoices.append(button);
  }
  el('shortcuts').replaceChildren();el('shortcutEditors').replaceChildren();
  for(const [i,id] of config.shortcuts.entries()){
   const info=LINKS.find(x=>x.id===id);
   const a=doc.createElement('a');a.className='shortcut';a.href=info.href;
   const symbol=doc.createElement('span');symbol.className='symbol';symbol.textContent=info.icon;symbol.setAttribute('aria-hidden','true');
   const name=doc.createElement('span');name.className='name';name.textContent=info[lang];a.append(symbol,name);el('shortcuts').append(a);
   const label=doc.createElement('label');label.textContent=(lang==='ar'?'اختصار ':'Shortcut ')+(i+1);
   const select=doc.createElement('select');select.setAttribute('aria-label',label.textContent);
   for(const link of LINKS){
    const o=doc.createElement('option');o.value=link.id;o.textContent=link[lang];select.append(o);
   }
   select.value=id;
   select.addEventListener('change',()=>{
    const replacement=select.value,other=config.shortcuts.indexOf(replacement);
    if(other>=0&&other!==i){config.shortcuts[other]=config.shortcuts[i]}
    config.shortcuts[i]=replacement;changed();
   });
   label.append(select);el('shortcutEditors').append(label);
  }
 };
 function changed(){config=normalize(config);render();if(!save(storage||{setItem:()=>{throw Error('unavailable')}},config)){
  status(lang==='ar'?'الإعدادات ظاهرة لكن تعذر حفظها على الجهاز.':'Preferences applied but could not be saved.');
 }else status(lang==='ar'?'تم حفظ تفضيلات لوحة القيادة.':'Cockpit preferences saved.');
 }
 el('clock24').addEventListener('change',e=>{config.clock24=e.target.checked;changed();showTime()});
 el('reset').addEventListener('click',()=>{config=normalize(null);changed();showTime()});
 render();showTime();root.setInterval(showTime,30*1000);
}
const api={KEY,LAYOUTS,PALETTES,LINKS,SOURCE_THEMES,normalize,read,save};
root.TablohCockpit=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);