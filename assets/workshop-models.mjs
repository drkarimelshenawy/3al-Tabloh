const endpoint='https://openrouter.ai/api/v1';
export const router='openrouter/free';
let freeIds=new Set([router]);
export const isFree=id=>freeIds.has(id);

export async function freeModels(signal){
 const response=await fetch(endpoint+'/models',{signal,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok)throw Error('catalog');
 const {data}=await response.json();
 const rows=data.filter(row=>typeof row.id==='string'&&row.id!==router&&
  row.architecture?.output_modalities?.includes('text')&&
  row.pricing?.prompt==='0'&&row.pricing?.completion==='0'&&
  Object.values(row.pricing).every(price=>Number(price)===0));
 freeIds=new Set([router,...rows.map(row=>row.id)]);
 return rows.map(({id,name})=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name));
}

export async function askModel({model,key,messages,signal}){
 if(!isFree(model))throw Error('model');
 const response=await fetch(endpoint+'/chat/completions',{
  method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal,
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify({model,messages,max_tokens:600,provider:{max_price:{prompt:0,completion:0,request:0}}})
 });
 if(!response.ok)throw Error(String(response.status));
 const data=await response.json(),answer=data.choices?.[0]?.message?.content;
 if(typeof answer!=='string'||!answer.trim())throw Error('empty');
 return {answer:answer.trim(),model:data.model||model};
}

// The production shell already trusts this AppCore origin. Activation requires
// the reviewed gateway route and an explicit AppCore flag on each platform.
const trialGateway='https://appcore-poc.dr-karimelshenawy.workers.dev/v1/workshop/ask';
export function workshopTrialEndpoint(config=globalThis.AppCoreConfig){
 return config?.flag('workshop_ai_trial')===true?trialGateway:null;
}
export async function askWorkshopTrial({query,language,signal}){
 const url=workshopTrialEndpoint();
 if(!url)throw Error('503');
 const response=await fetch(url,{
  method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal,
  headers:{'Content-Type':'application/json'},body:JSON.stringify({question:query,language:language==='ar'?'ar':'en'})
 });
 if(!response.ok)throw Error(String(response.status));
 const {answer}=await response.json();
 if(typeof answer!=='string'||!answer.trim())throw Error('empty');
 return {answer:answer.trim()};
}
