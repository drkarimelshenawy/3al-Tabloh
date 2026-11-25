import {checkAppCoreRelease} from './appcore-release.mjs';
async function start(){
 // APK registry is not a Web deployment registry.
 if(!globalThis.Capacitor?.isNativePlatform?.() || !navigator.onLine)return;
 try{
  const release=await checkAppCoreRelease(91001,(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(5000)}));
  if(!release)return;
  const link=document.createElement('a');
  link.href=release.url;link.target='_blank';link.rel='noopener noreferrer';
  link.textContent=(document.documentElement.lang==='en'?'Optional update: ':'تحديث اختياري: ')+release.version;
  const box=document.createElement('aside');box.setAttribute('role','status');box.append(link);
  const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label',document.documentElement.lang==='en'?'Dismiss':'إغلاق');close.onclick=()=>box.remove();box.append(close);
  document.body.prepend(box);
 }catch{/* Offline or unavailable service must never block startup. */}
}
if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
