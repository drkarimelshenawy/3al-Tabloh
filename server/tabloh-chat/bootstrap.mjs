// Server-only reconciliation; no token or webhook URL from clients.
async function reconcileWebhook({call,url,secret,marker,fingerprint,now=Date.now()}){
 let stage="getMe";
 const result=(status,detail)=>({status,fingerprint,checkedAt:now,...(detail?{detail}:{})});
 if(marker?.status==="ready"&&marker.fingerprint===fingerprint&&now-marker.checkedAt<3600000)return marker;
 try{
  const me=await call("getMe",{});
  if(me?.is_bot!==true||me.username?.toLowerCase()!=="tablohchatbot")return result("wrong-bot");
  stage="getWebhookInfo";
  const info=await call("getWebhookInfo",{});
  if(typeof info?.url!=="string")return result("telegram-unavailable",{stage,reason:"invalid-response"});
  if(info.url&&info.url!==url)return result("webhook-conflict");
  if(info.url!==url||marker?.status!=="ready"||marker.fingerprint!==fingerprint){
   stage="setWebhook";
   const ok=await call("setWebhook",{url,secret_token:secret,allowed_updates:["message"],drop_pending_updates:false,max_connections:2});
   if(ok!==true)return result("webhook-not-ready");
   stage="verifyWebhook";
   const verify=await call("getWebhookInfo",{});
   if(verify?.url!==url)return result("webhook-not-ready");
  }
  return result("ready");
 }catch(e){const code=Number.isInteger(e?.telegramCode)&&e.telegramCode>=100&&e.telegramCode<=599?e.telegramCode:null;return result("telegram-unavailable",{stage,reason:code?"telegram-http":e?.name==="TimeoutError"||e?.name==="AbortError"?"timeout":"transport-or-response",...(code?{code}:{})});}
}
export {reconcileWebhook};
