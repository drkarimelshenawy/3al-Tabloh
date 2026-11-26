export function decodeCatalog(fields,kind){
 if(!['content','database'].includes(kind))throw Error('Invalid kind');
 if(fields?.active?.booleanValue!==true)return null;
 const title=fields.title?.stringValue,body=fields.body?.stringValue,rawRevision=fields.revision?.integerValue;
 if(typeof rawRevision!=='string'||!(/^[1-9][0-9]*$/).test(rawRevision))throw Error('Invalid revision encoding');
 const revision=Number(rawRevision);
 if(typeof title!=='string'||!title.trim()||title.length>200||typeof body!=='string'||body.length>30000||!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid catalog');
 if(kind==='database'){const v=JSON.parse(body);if(!['vehicle','maintenance'].includes(v?.type)||typeof v.source!=='string'||!v.source.trim()||!['verified','estimated','unverified'].includes(v.verification))throw Error('Invalid record');}
 return {title,body,revision};
}
export async function readCatalog(kind,id){
 if(!['content','database'].includes(kind)||!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id))throw Error('Invalid key');
 const c=new AbortController(),t=setTimeout(()=>c.abort(),5000);
 try{const r=await fetch('https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents/publicCatalog/'+kind+'/items/'+id,{signal:c.signal,credentials:'omit',redirect:'error',cache:'no-store'});if(r.status===404)return null;if(!r.ok)throw Error('HTTP '+r.status);const raw=await r.text();if(raw.length>200000)throw Error('Oversized response');return decodeCatalog(JSON.parse(raw).fields,kind)}finally{clearTimeout(t)}
}
if(typeof document!=='undefined')globalThis.AppCoreCatalog=Object.freeze({read:readCatalog});
