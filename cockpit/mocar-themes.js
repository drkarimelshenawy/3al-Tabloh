/* MoCar 40.43 metadata, transcribed from user-supplied theme-packs/*/theme.json.
   Only layout names/design metadata are imported. No source APK code, server calls,
   fonts, device IDs, or remote configuration. Screenshots are reference previews. */
(function(root){'use strict';
 const THEMES=Object.freeze([
  Object.freeze({id:'main',ar:'الرئيسي',en:'Main',layout:'main',accent:null,background:'wallpapers/modern.webp',carWidth:160,index:0}),
  Object.freeze({id:'drive',ar:'القيادة',en:'Drive',layout:'drive',accent:'#FFB300',background:'wallpapers/modern.webp',carWidth:210,index:1}),
  Object.freeze({id:'circle',ar:'الدائرة المركزية',en:'Central circle',layout:'circle',accent:'#FE3211',background:'wallpapers/modern.webp',carWidth:90,index:2}),
  Object.freeze({id:'garage',ar:'جراج 3D',en:'3D garage',layout:'garage',accent:'#FE3211',background:'wallpapers/nebula.webp',carWidth:75,index:3,road:true}),
  Object.freeze({id:'modes',ar:'أوضاع القيادة',en:'Drive modes',layout:'modes',accent:null,background:'wallpapers/nebula.webp',carWidth:160,index:4}),
  Object.freeze({id:'tesla',ar:'تيسلا البسيط',en:'Simple Tesla',layout:'tesla',accent:'#FE3211',background:'wallpapers/modern.webp',carWidth:280,index:5})
 ]);
 function validTheme(id){return id==='none'||THEMES.some(x=>x.id===id)}
 const api=Object.freeze({THEMES,validTheme});
 root.TablohMoCarThemes=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
