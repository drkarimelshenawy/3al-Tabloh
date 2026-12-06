/* Shared chrome preferences; no vehicle data access. */
(function(){'use strict';
const glyphsUrl=document.currentScript?.src?.replace(/module-shell\.js(?:[?#].*)?$/,'garaj-pro-ui.js')||'../assets/garaj-pro-ui.js';
let iconRequestPending=false;
function applyIcons(){
 const nav=document.querySelector('.unified-module-nav');
 if(!nav)return;
 const render=globalThis.TablohGarajProUI?.semanticIcon;
 if(!render){
  if(!iconRequestPending){
   iconRequestPending=true;
   const script=document.createElement('script');
   script.src=glyphsUrl;script.addEventListener('load',applyIcons,{once:true});
   document.head.append(script);
  }
  return;
 }
 const sections=new Set(['home','cars','maintenance','activity','reports','settings']);
 for(const a of nav.querySelectorAll('a')){
  const key=a.getAttribute('href')?.split('#/')[1],slot=a.querySelector('span[aria-hidden=true]');
  if(!sections.has(key)||!slot||slot.querySelector('svg.tabloh-line-icon'))continue;
  slot.innerHTML=render(key);slot.firstElementChild.classList.add('module-semantic-icon');
 }
}
function apply(){
 let lang='ar',theme='light',accent='orange';
 try{lang=localStorage.getItem('3at-lang')==='en'?'en':'ar';theme=localStorage.getItem('3at-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 theme=theme==='dark'?'dark':'light';
 try{const stored=localStorage.getItem('3at-gpro-accent');if(['orange','teal','blue','purple'].includes(stored))accent=stored}catch{}
 document.documentElement.dataset.appAccent=accent;
 document.documentElement.dataset.appTheme=theme;
 if(document.documentElement.classList.contains('embedded-module'))document.documentElement.classList.toggle('dark',theme==='dark');
 document.querySelectorAll('.module-app-header [data-ar],.unified-module-nav [data-ar]').forEach(n=>n.textContent=n.dataset[lang]);
 applyIcons();
 document.querySelector('.unified-module-nav')?.setAttribute('aria-label',lang==='ar'?'أقسام التطبيق':'App sections');
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#071522':'#061d35');
}
window.TablohModuleLocale={get:()=>{try{return localStorage.getItem('3at-lang')==='en'?'en':'ar'}catch{return 'ar'}},set:lang=>{try{localStorage.setItem('3at-lang',lang==='en'?'en':'ar')}catch{}apply()}};
apply();window.addEventListener('pageshow',apply);window.addEventListener('storage',apply);document.addEventListener('DOMContentLoaded',apply);
 try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',apply)}catch{}
})();
(function(){if(window.parent===window||new URLSearchParams(location.search).get('embedded')!=='1')return;
 document.documentElement.classList.add('embedded-module');
 // The iframe can be wide even when the phone is upright. Follow the host orientation.
 if (window.frameElement?.matches('#app > .app-frame > .app-scroll > .embedded-module-frame') &&
     document.querySelector('#smart-obd, main.wrap #odometerFields')) {
   const landscape = window.parent.matchMedia('(orientation: landscape)');
   const syncLayout = () => document.documentElement.classList.toggle('main-landscape', landscape.matches);
   const resumeLayout = () => {
     syncLayout();
     landscape.addEventListener('change', syncLayout);
   };
   resumeLayout();
   window.addEventListener('pageshow', resumeLayout);
   window.addEventListener('pagehide', () => landscape.removeEventListener('change', syncLayout));
 }

 function sync(){document.documentElement.classList.toggle('dark',document.documentElement.dataset.appTheme==='dark');}
 sync();window.addEventListener('pageshow',sync);
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a)return;const u=new URL(a.href,location.href);if(u.origin!==location.origin)return;if(u.hash.startsWith('#/')&&/\/index\.html$/.test(u.pathname)){e.preventDefault();window.parent.location.hash=u.hash;}});
})();
