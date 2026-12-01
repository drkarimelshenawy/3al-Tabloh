/* Drive access is bound to the linked Google subject, not the selected email hint. */
(function(root){
'use strict';
const DRIVE='https://www.googleapis.com/auth/drive.file',USERINFO='https://openidconnect.googleapis.com/v1/userinfo';
function subject(value){return typeof value==='string'&&/^[A-Za-z0-9_-]{1,255}$/.test(value)}
function createSession({getSubject,authorize,fetchImpl=root.fetch,clock=()=>Date.now()}){
 let generation=0,cached=null,pending=null;
 function reset(){generation++;cached=null;pending=null}
 async function assertOwner(owner,epoch=generation){if(epoch!==generation||!subject(owner)||await getSubject()!==owner||epoch!==generation)throw Error('drive-account-changed');return owner}
 async function token(){
  const epoch=generation,owner=await getSubject();await assertOwner(owner,epoch);
  if(cached?.owner===owner&&cached.epoch===epoch&&clock()<cached.expires-60000)return {token:cached.token,owner,epoch};
  if(pending?.owner===owner&&pending.epoch===epoch)return pending.promise;
  const ticket={owner,epoch};
  ticket.promise=(async()=>{
   const grant=await authorize(owner);
   await assertOwner(owner,epoch);
   if(!grant||typeof grant.access_token!=='string'||!grant.access_token||!String(grant.scope||'').split(/\s+/).includes(DRIVE))throw Error('drive-grant-invalid');
   const lifetime=Number(grant.expires_in);
   if(!Number.isFinite(lifetime)||lifetime<=60||lifetime>86400)throw Error('drive-grant-expiry');
   const r=await fetchImpl(USERINFO,{headers:{Authorization:'Bearer '+grant.access_token},credentials:'omit',redirect:'error',cache:'no-store',signal:root.AbortSignal?.timeout?.(10000)});
   if(!r.ok||(await r.json()).sub!==owner)throw Error('drive-account-mismatch');
   await assertOwner(owner,epoch);
   cached={token:grant.access_token,owner,epoch,expires:clock()+lifetime*1000};return {token:cached.token,owner,epoch};
  })().finally(()=>{if(pending===ticket)pending=null});
  pending=ticket;return ticket.promise;
 }
 function invalidate(t){if(cached?.token===t)cached=null}
 return Object.freeze({token,reset,assertOwner,invalidate});
}
function validDriveUrl(raw){
 return typeof raw==='string'&&/^https:\/\/www\.googleapis\.com\/(?:upload\/)?drive\/v3\/files(?:\/[A-Za-z0-9_%.-]+)?(?:\?[^#]*)?$/.test(raw)&&!raw.includes('\\');
}
const api=Object.freeze({createSession,validDriveUrl,subject});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TablohDriveSession=api;
})(globalThis);
