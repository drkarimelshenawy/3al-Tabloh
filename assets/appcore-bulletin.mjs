import {refresh,pilotScope} from './appcore-config.mjs';
import {createInbox} from './appcore-inbox.mjs';
const baseKey='appcore:bulletin:seen';
let pending=false,epoch=0,activeDialog=null;const last={production:0,pilot:0},seen={production:0,pilot:0};
const scopeNow=()=>pilotScope()?'pilot':'production';
export function decodeBulletin(fields){
 const revision=Number(fields?.revision?.integerValue),title=fields?.title?.stringValue,body=fields?.body?.stringValue;
 if(fields?.appId?.stringValue!=='3al-tabloh'||fields?.active?.booleanValue!==true||!Number.isSafeInteger(revision)||revision<1||typeof title!=='string'||!title.length||title.length>100||typeof body!=='string'||!body.length||body.length>1000)return null;
 return {revision,title,body};
}
async function check(){
 const pilot=pilotScope(),scope=pilot?'pilot':'production',key=baseKey+(pilot?':pilot':''),ticket=epoch;
 if(pending||Date.now()-last[scope]<300000||document.visibilityState!=='visible')return;
 pending=true;last[scope]=Date.now();
 const controller=new AbortController();let timer;
 try{
 const cfg=await refresh();if(ticket!==epoch||pilotScope()!==pilot||cfg.maintenance||cfg.flags.disable_bulletins)return;
 timer=setTimeout(()=>controller.abort(),5000);
 const r=await fetch('https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents/'+(pilot?'pilotBulletins':'publicBulletins')+'/3al-tabloh',{signal:controller.signal,credentials:'omit',redirect:'error',cache:'no-store'});
 if(!r.ok)return;const raw=await r.text();if(raw.length>16384)return;
 const d=decodeBulletin(JSON.parse(raw).fields);if(!d||ticket!==epoch||scopeNow()!==scope)return;
 const inbox=createInbox();if(inbox.hasReceived(scope,d.revision))return;
 if(inbox.receive(scope,d))globalThis.dispatchEvent(new Event('appcore-inbox-change'));
 try{seen[scope]=Math.max(seen[scope],Number(localStorage.getItem(key))||0)}catch{}
 if(ticket!==epoch||pilotScope()!==pilot||d.revision<=seen[scope]||document.visibilityState!=='visible'||activeDialog)return;
 const dialog=document.createElement('dialog'),h=document.createElement('h2'),p=document.createElement('p'),b=document.createElement('button');
 h.textContent=(pilot?'[Pilot] ':'')+d.title;p.textContent=d.body;b.textContent=document.documentElement.lang==='en'?'OK':'حسنًا';b.onclick=()=>dialog.close();dialog.append(h,p,b);dialog.addEventListener('close',()=>{dialog.remove();if(activeDialog===dialog)activeDialog=null},{once:true});document.body.append(dialog);try{dialog.showModal();activeDialog=dialog}catch{dialog.remove();return}seen[scope]=d.revision;try{localStorage.setItem(key,String(seen[scope]))}catch{}
 }catch{}finally{clearTimeout(timer);pending=false;if(ticket!==epoch)void check()}
}
if(typeof document!=='undefined'){document.addEventListener('visibilitychange',check);globalThis.addEventListener('online',check);globalThis.addEventListener('appcore-pilot-change',()=>{epoch++;last[scopeNow()]=0;activeDialog?.close();if(!pending)void check()});void check()}
