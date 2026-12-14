// Tabloh Chat transport-independent foundation. No deployment or credentials.
function parseCommand(input) {
  if(typeof input!=="string"||input.length>500) return {kind:"unknown"};
  const s=input.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/٫/g,".").replace(/\s+/g," ");
  const m=/^\/([a-z_]+)(?:@([a-z0-9_]+))?(?: (.+))?$/i.exec(s);
  if(m){
    if(m[2]&&m[2].toLowerCase()!=="tablohchatbot")return {kind:"ignore"};
    const kind=m[1].toLowerCase(),arg=m[3]||"";
    if((kind==="start"||kind==="link")&&arg)return /^[A-Za-z0-9_-]{32,64}$/.test(arg)?{kind:"link",code:arg}:{kind:"invalid"};
    if(kind==="confirm")return /^[A-Za-z0-9_-]{22,64}$/.test(arg)?{kind,code:arg}:{kind:"invalid"};
    if(kind==="expense"){const a=/^(\d{1,7}(?:\.\d{1,2})?) (.{1,100})$/.exec(arg);return a&&Number(a[1])>0?{kind,amount:Number(a[1]),description:a[2]}:{kind:"expenseHelp"};}
    if(arg)return {kind:"invalid"};
    if(["start","link","help","vehicles","status","maintenance","fuel","expenses","trips","diagnostics","reports","alerts","settings","support","unlink","cancel"].includes(kind))return {kind};
  }
  const aliases={"مركباتي":"vehicles","حالة العربية":"status","حالة المركبة":"status","الصيانة":"maintenance","الوقود":"fuel","المصروفات":"expenses","الرحلات":"trips","الأعطال":"diagnostics","التقارير":"reports","التنبيهات":"alerts","الإعدادات":"settings","إلغاء الربط":"unlink","مساعدة":"help"};
  if(Object.hasOwn(aliases,s))return {kind:aliases[s]};
  const expense=/^سجل مصروف (\d{1,7}(?:\.\d{1,2})?) (?:جنيه )?(.{1,100})$/.exec(s);
  if(expense&&Number(expense[1])>0)return {kind:"expense",amount:Number(expense[1]),description:expense[2]};
  return {kind:"unknown"};
}

function telegramUpdate(update){
  const m=update?.message;
  if(!Number.isSafeInteger(update?.update_id)||update.update_id<0||m?.chat?.type!=="private"||m?.from?.is_bot!==false||!Number.isSafeInteger(m.from.id)||m.from.id<=0||m.chat.id!==m.from.id||typeof m.text!=="string")return null;
  return {channel:"telegram",actorId:String(m.from.id),conversationId:String(m.chat.id),eventId:String(update.update_id),text:m.text};
}

function createChatCore({gateway,links,intents}){
  const scopes={vehicles:"vehicles:read",status:"vehicles:read",maintenance:"maintenance:read",fuel:"fuel:read",expenses:"expenses:read",trips:"trips:read",diagnostics:"diagnostics:read",reports:"reports:read",alerts:"alerts:read",expense:"expenses:write"};
  const help="عَ التابلوه | Tabloh Chat\n/vehicles المركبات\n/status حالة المركبة\n/maintenance الصيانة\n/fuel الوقود\n/expenses المصروفات\n/expense 500 تغيير إطار — تسجيل مصروف بعد التأكيد\n/trips الرحلات\n/diagnostics آخر تشخيص متزامن\n/reports التقارير\n/alerts التنبيهات\n/settings الإعدادات\n/unlink إلغاء الربط";
  const notLinked="اربط حسابك من إعدادات Tabloh Chat داخل التطبيق أولاً. لا ترسل كلمة مرور أو رمز Google هنا.";
  return async function handle(event){
    if(!event||event.channel!=="telegram"||!/^[1-9]\d{0,15}$/.test(event.actorId)||event.conversationId!==event.actorId||!/^\d{1,16}$/.test(event.eventId))return null;
    const c=parseCommand(event.text),actor={channel:event.channel,actorId:event.actorId};
    if(c.kind==="ignore")return null;
    try{
      if(c.kind==="start"||c.kind==="help")return help;
      if(c.kind==="link"&&c.code){const ok=await links.claim({actor,code:c.code,eventId:event.eventId});return ok===true?"تم ربط حسابك. استخدم /vehicles.":ok?.status==="pending"?"ارجع للتطبيق وأكد الربط. رقم حساب تليجرام: "+event.actorId:"تعذر الربط. اطلب رمزاً جديداً من التطبيق.";}
      if(c.kind==="link")return notLinked;
      if(c.kind==="support")return "الدعم الفني متاح من داخل التطبيق. لا تشارك بيانات دخولك.";
      const link=await links.resolve(actor);
      if(!link||typeof link.accountId!=="string"||!link.accountId||typeof link.linkId!=="string"||!link.linkId||!Array.isArray(link.scopes))return notLinked;
      const context={actor,accountId:link.accountId,linkId:link.linkId,eventId:event.eventId};
      if(c.kind==="unlink"){return await links.revoke(context)===true?"تم إلغاء الربط.":"تعذر إلغاء الربط؛ حاول مرة أخرى من التطبيق.";}
      if(c.kind==="settings")return "الحساب مرتبط. إدارة الصلاحيات من التطبيق، أو /unlink لإلغاء الربط.";
      if(c.kind==="expenseHelp")return "اكتب /expense 500 تغيير إطار. سيُطلب التأكيد قبل التسجيل.";
      if(c.kind==="cancel"){await intents.cancel(context);return "تم طلب إلغاء عملية التسجيل المعلقة.";}
      if(c.kind==="confirm"){
        if(!link.scopes.includes("expenses:write"))return "صلاحية تسجيل المصروفات غير مفعلة.";
        const result=await intents.commit({...context,code:c.code});
        if(result?.status==="applied")return "تم تسجيل المصروف وتأكيد حفظه.";
        if(result?.status==="queued")return "تم استلام الطلب؛ لم يتم حفظه في التطبيق بعد.";
        return "لم يتم تأكيد التسجيل. راجع التطبيق أو أنشئ طلباً جديداً.";
      }
      if(!Object.hasOwn(scopes,c.kind))return "الأمر غير معروف. استخدم /help.";
      if(!link.scopes.includes(scopes[c.kind]))return "الصلاحية غير مفعلة. راجع إعدادات التطبيق.";
      if(c.kind==="expense"){
        const p=await intents.prepare({...context,amount:c.amount,description:c.description,currency:"EGP"});
        if(!p||!/^[A-Za-z0-9_-]{22,64}$/.test(p.code)||typeof p.vehicleLabel!=="string"||!p.vehicleLabel.trim())return "حدد المركبة من التطبيق ثم حاول مرة أخرى.";
        return "تأكيد مصروف "+c.amount.toFixed(2)+" جنيه — "+c.description+"\nالمركبة: "+p.vehicleLabel.slice(0,120)+"\n/confirm "+p.code+"\n/cancel للإلغاء";
      }
      const r=await gateway.read({...context,operation:c.kind});
      if(r?.status!=="ok"||typeof r.text!=="string"||!r.text.trim()||typeof r.syncedAt!=="string"||!Number.isFinite(Date.parse(r.syncedAt)))return "لا توجد بيانات متزامنة متاحة حالياً. افتح التطبيق للمزامنة.";
      return r.text.slice(0,3300)+"\nآخر مزامنة: "+new Date(r.syncedAt).toISOString();
    }catch{return "الخدمة غير متاحة حالياً. لم يتم تأكيد أي تغيير؛ راجع التطبيق.";}
  };
}

function createTelegramTransport({token,fetcher=globalThis.fetch}){
  if(typeof token!=="string"||!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token))throw Error("telegram-token-required");
  return async function send(event,text){
    if(event?.channel!=="telegram"||event.actorId!==event.conversationId||!/^[1-9]\d{0,15}$/.test(event.conversationId)||typeof text!=="string"||!text||text.length>4096)throw Error("invalid-reply");
    let res;
    try{res=await fetcher("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:event.conversationId,text,link_preview_options:{is_disabled:true}}),redirect:"error",signal:AbortSignal.timeout(10000)});}catch{throw Error("telegram-unavailable");}
    let body;try{body=await res.json();}catch{throw Error("telegram-invalid-response");}
    if(res.status===429){const seconds=Number(body?.parameters?.retry_after);return {status:"retry",retryAfterSeconds:Number.isFinite(seconds)?Math.max(1,Math.ceil(seconds)):30};}
    if(!res.ok||body?.ok!==true)throw Error("telegram-send-failed");
    return {status:"sent"};
  };
}

function secureEqual(a,b){
  if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length||a.length<32||a.length>256)return false;
  let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}

function createWebhook({secret,queue}){
  if(typeof secret!=="string"||!/^[A-Za-z0-9_-]{32,256}$/.test(secret))throw Error("webhook-secret-required");
  return async function webhook(req){
    if(req.method!=="POST")return new Response(null,{status:405});
    if(!secureEqual(req.headers.get("X-Telegram-Bot-Api-Secret-Token"),secret))return new Response(null,{status:403});
    try{
      if(!req.body)return new Response(null,{status:400});
      const reader=req.body.getReader(),decoder=new TextDecoder();let size=0,raw="";
      while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();return new Response(null,{status:413});}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
      let update;try{update=JSON.parse(raw);}catch{return new Response(null,{status:400});}
      const event=telegramUpdate(update);
      if(!event)return new Response(null,{status:200});
      // Durable enqueue must deduplicate (channel,eventId) atomically before ACK.
      if(await queue.enqueue(event)!==true)return new Response(null,{status:503});
      return new Response(null,{status:200});
    }catch{return new Response(null,{status:503});}
  };
}
export {parseCommand,telegramUpdate,createChatCore,createTelegramTransport,createWebhook};
