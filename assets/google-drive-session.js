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
 async function capture(){const epoch=generation,owner=await getSubject();await assertOwner(owner,epoch);return Object.freeze({owner,epoch})}
 function invalidate(t){if(cached?.token===t)cached=null}
 return Object.freeze({token,reset,assertOwner,invalidate,capture});
}
function validDriveUrl(raw){
 return typeof raw==='string'&&/^https:\/\/www\.googleapis\.com\/(?:upload\/)?drive\/v3\/files(?:\/[A-Za-z0-9_%.-]+)?(?:\?[^#]*)?$/.test(raw)&&!raw.includes('\\');
}
function validateIdentityClaims(p,clientId,nonce,now=Date.now()){
 const seconds=Math.floor(now/1000);
 if(!p||p.aud!==clientId||!['accounts.google.com','https://accounts.google.com'].includes(p.iss)||!subject(p.sub)||!Number.isSafeInteger(p.exp)||p.exp<=seconds||!Number.isSafeInteger(p.iat)||p.iat>seconds+60||p.exp<=p.iat||p.exp-p.iat>86400||(nonce!==undefined&&p.nonce!==nonce))throw Error('google-credential-claims-invalid');
 return p;
}
function fromBase64url(value){
 if(typeof value!=='string'||!value||!/^[A-Za-z0-9_-]+$/.test(value))throw Error('google-token-invalid');
 const b=value.replace(/-/g,'+').replace(/_/g,'/'),raw=root.atob(b+'='.repeat((4-b.length%4)%4));
 return Uint8Array.from(raw,ch=>ch.charCodeAt(0));
}
async function verifyGoogleCredential(token,clientId,nonce,{fetchImpl=root.fetch,cryptoImpl=root.crypto,now=Date.now()}={}){
 if(typeof token!=='string'||token.length>16384||!cryptoImpl?.subtle)throw Error('google-credential-invalid');
 const parts=token.split('.');if(parts.length!==3)throw Error('google-token-invalid');
 const parse=value=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(fromBase64url(value)));
 const header=parse(parts[0]),claims=validateIdentityClaims(parse(parts[1]),clientId,nonce,now);
 if(header.alg!=='RS256'||typeof header.kid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(header.kid))throw Error('google-token-header-invalid');
 const response=await fetchImpl('https://www.googleapis.com/oauth2/v3/certs',{credentials:'omit',redirect:'error',cache:'no-cache',signal:root.AbortSignal?.timeout?.(10000)});
 if(!response.ok)throw Error('google-signing-keys-unavailable');
 const keys=(await response.json()).keys;
 if(!Array.isArray(keys)||keys.length>20)throw Error('google-signing-keys-invalid');
 const candidates=keys.filter(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
 if(candidates.length!==1)throw Error('google-signing-key-invalid');
 const key=await cryptoImpl.subtle.importKey('jwk',candidates[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await cryptoImpl.subtle.verify('RSASSA-PKCS1-v1_5',key,fromBase64url(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])))throw Error('google-token-signature-invalid');
 return claims;
}

function sameSnapshot(a,b,stores){return stores.every(name=>Array.isArray(a?.[name])&&Array.isArray(b?.[name])&&JSON.stringify(a[name])===JSON.stringify(b[name]))}
function compareSnapshots(local,remote,stores){
 const result={localOnly:0,remoteOnly:0,changed:0,identical:0};
 for(const name of stores.filter(n=>n!=='settings')){
  const a=new Map(local[name].map(r=>[r.id,r])),b=new Map(remote[name].map(r=>[r.id,r]));
  for(const [id,row] of a){if(!b.has(id))result.localOnly++;else if(JSON.stringify(row)!==JSON.stringify(b.get(id)))result.changed++;else result.identical++}
  for(const id of b.keys())if(!a.has(id))result.remoteOnly++;
 }
 return result;
}
const api=Object.freeze({createSession,validDriveUrl,subject,validateIdentityClaims,verifyGoogleCredential,sameSnapshot,compareSnapshots});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TablohDriveSession=api;
})(globalThis);
