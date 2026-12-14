// Server-only reconciliation; no token or webhook URL from clients.
async function reconcileWebhook({call,url,secret,marker,fingerprint,now=Date.now()}){
 const result=(status)=>({status,fingerprint,checkedAt:now});
 if(marker?.status==="ready"&&marker.fingerprint===fingerprint&&now-marker.checkedAt<3600000)return marker;
 try{
  const me=await call("getMe",{});
  if(me?.is_bot!==true||me.username?.toLowerCase()!=="tablohchatbot")return result("wrong-bot");
  const info=await call("getWebhookInfo",{});
  if(typeof info?.url!=="string")return result("telegram-unavailable");
  if(info.url&&info.url!==url)return result("webhook-conflict");
  if(info.url!==url||marker?.status!=="ready"||marker.fingerprint!==fingerprint){
   const ok=await call("setWebhook",{url,secret_token:secret,allowed_updates:["message"],drop_pending_updates:false,max_connections:2});
   if(ok!==true)return result("webhook-not-ready");
   const verify=await call("getWebhookInfo",{});
   if(verify?.url!==url)return result("webhook-not-ready");
  }
  return result("ready");
 }catch{return result("telegram-unavailable");}
}
export {reconcileWebhook};
