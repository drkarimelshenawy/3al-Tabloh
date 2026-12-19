import {createFetchHandler} from './adapter.mjs';
export {RouteQuota} from './quota.mjs';

let handler, configuredKey, configuredQuota;
export default {
 fetch(request,env) {
  try {
   const quota=env.ROUTE_QUOTA;
   if(!quota||typeof quota.get!=='function'||typeof quota.idFromName!=='function')
    throw Error('pilot-quota-binding-missing');
   if(!handler||env.GEOAPIFY_API_KEY!==configuredKey||quota!==configuredQuota){
    handler=createFetchHandler({apiKey:env.GEOAPIFY_API_KEY,admit:async({signal})=>{
     const guard=quota.get(quota.idFromName('geoapify-routing-pilot'));
     const result=await guard.fetch('https://quota.internal/admit',{method:'POST',signal});
     if(result.status===204)return true;
     if(result.status===429)return {retryAfter:Number(result.headers.get('Retry-After'))||1};
     throw Error('pilot-quota-unavailable');
    }});
    configuredKey=env.GEOAPIFY_API_KEY;
    configuredQuota=quota;
   }
   return handler(request);
  }catch{
   return new Response('{"error":"provider-unavailable"}',{
    status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}
   });
  }
 }
};

