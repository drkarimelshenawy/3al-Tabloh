import {refresh} from './appcore-config.mjs';
const key='appcore:bulletin:seen';
let pending=false,last=0,seen=0;
export function decodeBulletin(fields){
 const revision=Number(fields?.revision?.integerValue),title=fields?.title?.stringValue,body=fields?.body?.stringValue;
 if(fields?.appId?.stringValue!=='3al-tabloh'||fields?.active?.booleanValue!==true||!Number.isSafeInteger(revision)||revision<1||typeof title!=='string'||!title.length||title.length>100||typeof body!=='string'||!body.length||body.length>1000)return null;
 return {revision,title,body};
}
async function check(){
 if(pending||Date.now()-last<300000||document.visibilityState!=='visible')return;
 pending=true;last=Date.now();
 const controller=new AbortController();let timer;
 try{
 const cfg=await refresh();if(cfg.maintenance||cfg.flags.disable_bulletins)return;
 timer=setTimeout(()=>controller.abort(),5000);
 const r=await fetch('https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents/publicBulletins/3al-tabloh',{signal:controller.signal,credentials:'omit',redirect:'error',cache:'no-store'});
 if(!r.ok)return;const raw=await r.text();if(raw.length>16384)return;
 const d=decodeBulletin(JSON.parse(raw).fields);if(!d)return;
 try{seen=Math.max(seen,Number(localStorage.getItem(key))||0)}catch{}
 if(d.revision<=seen||document.visibilityState!=='visible')return;
 const dialog=document.createElement('dialog'),h=document.createElement('h2'),p=document.createElement('p'),b=document.createElement('button');
 h.textContent=d.title;p.textContent=d.body;b.textContent='OK';b.onclick=()=>dialog.close();dialog.append(h,p,b);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();seen=d.revision;try{localStorage.setItem(key,String(seen))}catch{}
 }catch{}finally{clearTimeout(timer);pending=false}
}
if(typeof document!=='undefined'){document.addEventListener('visibilitychange',check);globalThis.addEventListener('online',check);void check()}
