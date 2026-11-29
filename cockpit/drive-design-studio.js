/* Original Drive Studio — opt-in visual overlay; never writes Garage or legacy Cockpit data. */
(function(root){
'use strict';
const KEY='3al-tabloh:drive:design:v1';
const THEMES=Object.freeze([
{id:'sovereign',ar:'السيادة',en:'Sovereign Navy',descAr:'كحلي ملكي ولمسات شامبانيا',descEn:'Royal navy and champagne',base:'#06172B',tile:'#122C44',accent:'#D9AC64'},
{id:'carbon',ar:'كاربون RS',en:'Carbon RS',descAr:'رياضي حاد بخطوط حمراء',descEn:'Sharp scarlet motorsport',base:'#0C1118',tile:'#1A222D',accent:'#FF675A'},
{id:'pearl',ar:'لؤلؤ النهار',en:'Pearl Day',descAr:'فاتح ومريح تحت الشمس',descEn:'Bright daylight clarity',base:'#F4F7FB',tile:'#FFFFFF',accent:'#126FA0'},
{id:'aurora',ar:'أورورا',en:'Aurora EV',descAr:'سماوي وبنفسجي كهربائي',descEn:'Electric cyan and violet',base:'#09142E',tile:'#172A50',accent:'#79D8FF'},
{id:'heritage',ar:'التراث',en:'Heritage Analog',descAr:'عدادات كلاسيكية دافئة',descEn:'Warm classic instruments',base:'#201914',tile:'#352A24',accent:'#E6BA7A'},
{id:'rally',ar:'رالي الصحراء',en:'Desert Rally',descAr:'تفاصيل قوية وإضاءة دافئة',descEn:'Rugged warm highlights',base:'#211D17',tile:'#363128',accent:'#FFA753'},
{id:'oled',ar:'أوليد',en:'Pure OLED',descAr:'أسود حقيقي بلا تشويش',descEn:'True black, low distraction',base:'#000000',tile:'#090C0E',accent:'#60D8AF'},
{id:'nebula',ar:'نيبولا',en:'Nebula Glass',descAr:'زجاج ليلي بألوان مميزة',descEn:'Iridescent night glass',base:'#0D1029',tile:'#242349',accent:'#BB9BFF'}
]);
const SCENES=Object.freeze([
{id:'horizon',ar:'الأفق',en:'Horizon',descAr:'عداد رئيسي في المنتصف',descEn:'Centered instrument dial'},
{id:'navigator',ar:'الملاح',en:'Navigator',descAr:'تركيز على الملاحة والاختصارات',descEn:'Navigation and quick access'},
{id:'pilot',ar:'الطيّار',en:'Pilot',descAr:'عداد كبير وبيانات واضحة',descEn:'Instrument-first cockpit'},
{id:'city',ar:'المدينة',en:'City',descAr:'مدمج للمشاوير اليومية',descEn:'Compact daily dashboard'},
{id:'heritage',ar:'الكلاسيكي',en:'Heritage',descAr:'عدادات مزدوجة ولمسة تراثية',descEn:'Twin-panel classic cockpit'},
{id:'minimal',ar:'الهادئ',en:'Minimal',descAr:'تركيز على المعلومات الضرورية',descEn:'Essentials with less clutter'},
{id:'portrait',ar:'العمودي',en:'Portrait',descAr:'واجهة متدرجة للشاشات الرأسية',descEn:'Vertical-first display'},
{id:'ultrawide',ar:'العريض',en:'Ultra-wide',descAr:'مساحات كبيرة للشاشات العريضة',descEn:'Panoramic head-unit layout'}
]);
const valid=(list,id)=>id==='original'||list.some(item=>item.id===id);
const normalize=value=>{
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 return {skin:valid(THEMES,v.skin)?v.skin:'original',scene:valid(SCENES,v.scene)?v.scene:'original'};
};
const read=storage=>{try{return normalize(JSON.parse(storage.getItem(KEY)||'null'))}catch{return normalize(null)}};
const save=(storage,value)=>{try{storage.setItem(KEY,JSON.stringify(normalize(value)));return true}catch{return false}};
function apply(doc,state){
 if(state.skin==='original'){if(doc.body.dataset.runtime)doc.body.dataset.driveSkin='sovereign';else delete doc.body.dataset.driveSkin;}
 else doc.body.dataset.driveSkin=state.skin;
 if(state.scene==='original'){if(doc.body.dataset.runtime)doc.body.dataset.driveScene=doc.body.dataset.runtime==='autohome'?'city':'horizon';else delete doc.body.dataset.driveScene;}
 else doc.body.dataset.driveScene=state.scene;
}
function init(){
 const doc=root.document,studio=doc?.getElementById('driveStudio');
 if(!studio)return;
 const ar=doc.documentElement.lang!=='en';
 const say=(arabic,english)=>ar?arabic:english;
 let storage=null;try{storage=root.localStorage}catch{}
 let state=read(storage||{getItem:()=>null});
 const status=doc.getElementById('driveStudioStatus');
 const label=doc.getElementById('driveStudioCurrent');
 const reset=doc.getElementById('driveStudioReset');
 function announce(message){status.textContent=message;}
 function renderGroup(kind,items,holderId){
  const holder=doc.getElementById(holderId);holder.replaceChildren();
  for(const item of items){
   const button=doc.createElement('button');
   button.type='button';button.className='drive-studio-option';
   button.setAttribute('aria-pressed',String(state[kind]===item.id));
   const preview=doc.createElement('span');
   preview.setAttribute('aria-hidden','true');
   preview.className=kind==='skin'?'drive-skin-mini':'drive-scene-mini';
   if(kind==='skin'){
    preview.style.setProperty('--skin-bg',item.base);
    preview.style.setProperty('--skin-tile',item.tile);
    preview.style.setProperty('--skin-accent',item.accent);
   }else preview.dataset.previewScene=item.id;
   for(let i=0;i<3;i++){const shard=doc.createElement('i');preview.append(shard);}
   const name=doc.createElement('strong');name.textContent=item[ar?'ar':'en'];
   const desc=doc.createElement('small');desc.textContent=item[ar?'descAr':'descEn'];
   button.append(preview,name,desc);
   button.addEventListener('click',()=>{state=normalize({...state,[kind]:item.id});apply(doc,state);render();announce(save(storage||{setItem(){throw Error('storage denied')}},state)?say('تم حفظ تصميم Drive.','Drive design saved.'):say('تم تطبيق التصميم، لكن تعذر حفظه على الجهاز.','Design applied but could not be saved on this device.'));});
   holder.append(button);
  }
 }
 function render(){
  apply(doc,state);
  renderGroup('skin',THEMES,'driveStudioSkins');
  renderGroup('scene',SCENES,'driveStudioScenes');
  const skin=THEMES.find(x=>x.id===state.skin);
  const scene=SCENES.find(x=>x.id===state.scene);
  label.textContent=say('الثيم: ','Theme: ')+(skin?skin[ar?'ar':'en']:say('الأصلي','Original'))+
   ' • '+say('التخطيط: ','Layout: ')+(scene?scene[ar?'ar':'en']:say('الأصلي','Original'));
 }
 reset.addEventListener('click',()=>{
  state=normalize(null);
  apply(doc,state);
  let ok=false;try{if(storage){storage.removeItem(KEY);ok=true}}catch{}
  render();announce(ok?say('تمت استعادة تصميم Cockpit الأصلي دون تغيير بياناتك.','Original Cockpit styling restored; your data is unchanged.'):say('تمت الاستعادة مؤقتًا لكن تعذر حفظها.','Reset applied, but it could not be persisted.'));
 });
 render();
}
const api=Object.freeze({KEY,THEMES,SCENES,normalize,read,save,apply});
root.TablohDriveStudio=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
