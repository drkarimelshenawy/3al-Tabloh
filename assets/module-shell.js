/* Shared chrome preferences; no vehicle data access. */
(function(){'use strict';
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
 const icons={home:'icons-v4/home.svg',cars:'icons/gauge.png',maintenance:'icons/nextservice.png',activity:'icons/report.png',reports:'icons/report.png',settings:'icons-v4/settings.svg'};
 for(const a of document.querySelectorAll('.unified-module-nav a')){const key=a.getAttribute('href')?.split('#/')[1],slot=a.querySelector('span[aria-hidden=true]');if(!icons[key]||!slot||slot.querySelector('img'))continue;const im=document.createElement('img');im.src='../assets/garaj-pro/'+icons[key];im.alt='';im.className='module-semantic-icon';slot.replaceChildren(im)}
 document.querySelector('.unified-module-nav')?.setAttribute('aria-label',lang==='ar'?'أقسام التطبيق':'App sections');
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#071522':'#061d35');
}
window.TablohModuleLocale={get:()=>{try{return localStorage.getItem('3at-lang')==='en'?'en':'ar'}catch{return 'ar'}},set:lang=>{try{localStorage.setItem('3at-lang',lang==='en'?'en':'ar')}catch{}apply()}};
apply();window.addEventListener('pageshow',apply);window.addEventListener('storage',apply);document.addEventListener('DOMContentLoaded',apply);
 try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',apply)}catch{}
})();
(function(){if(window.parent===window||new URLSearchParams(location.search).get('embedded')!=='1')return;
 document.documentElement.classList.add('embedded-module');
 function sync(){document.documentElement.classList.toggle('dark',document.documentElement.dataset.appTheme==='dark');}
 sync();window.addEventListener('pageshow',sync);
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a)return;const u=new URL(a.href,location.href);if(u.origin!==location.origin)return;if(u.hash.startsWith('#/')&&/\/index\.html$/.test(u.pathname)){e.preventDefault();window.parent.location.hash=u.hash;}});
})();
