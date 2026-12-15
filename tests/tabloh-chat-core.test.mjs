import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCommand,telegramUpdate,createChatCore,createTelegramTransport,createWebhook} from '../server/tabloh-chat/core.mjs';
async function checks(assert){
 const event={channel:"telegram",actorId:"123",conversationId:"123",eventId:"4",text:"/expenses"};
 const valid={update_id:4,message:{from:{id:123,is_bot:false},chat:{type:"private",id:123},text:"/expenses"}};
 assert(parseCommand("سجل مصروف ٥٠٠ جنيه إطار").amount===500,"Arabic numbers");
 assert(parseCommand("/expense 0 test").kind==="expenseHelp","zero rejected");
 assert(parseCommand("/expense 12.345 test").kind==="expenseHelp","precision");
 assert(parseCommand("/status@otherbot").kind==="ignore","wrong bot");
 assert(telegramUpdate(valid).actorId==="123","private update");
 assert(telegramUpdate({...valid,message:{...valid.message,chat:{type:"group",id:123}}})===null,"group rejected");
 assert(telegramUpdate({...valid,message:{...valid.message,chat:{type:"private",id:321}}})===null,"identity mismatch");
 let link=null,readCount=0,commitCount=0,prepCount=0;
 const handle=createChatCore({links:{resolve:async()=>link,claim:async()=>false,revoke:async()=>true},gateway:{read:async ctx=>{readCount++;assert(ctx.accountId==="owner1","account binding");return {status:"ok",text:"500 جنيه",syncedAt:"2026-12-14T00:00:00Z"};}},intents:{prepare:async()=>{prepCount++;return {code:"a".repeat(24),vehicleLabel:"Toyota"};},commit:async()=>{commitCount++;return {status:"queued"};},cancel:async()=>true}});
 assert((await handle(event)).includes("اربط")&&readCount===0,"unlinked denied");
 link={accountId:"owner1",linkId:"link1",scopes:[]};
 assert((await handle(event)).includes("الصلاحية")&&readCount===0,"scope denied");
 link.scopes=["expenses:read","expenses:write"];
 assert((await handle(event)).includes("آخر مزامنة")&&readCount===1,"read");
 assert(await handle({...event,conversationId:"999"})===null,"actor mismatch");
 assert((await handle({...event,text:"/expense 500 tire"})).includes("/confirm")&&prepCount===1&&commitCount===0,"explicit confirmation");
 assert((await handle({...event,text:"/confirm "+"a".repeat(24)})).includes("لم يتم حفظه")&&commitCount===1,"queued not applied");
 link.scopes=[];
 assert((await handle({...event,text:"/confirm "+"a".repeat(24)})).includes("صلاحية")&&commitCount===1,"revoked write scope");
 const send=createTelegramTransport({token:"123:"+"x".repeat(25),fetcher:async(url,options)=>{assert(JSON.parse(options.body).chat_id==="123","send only actor");return {status:429,ok:false,json:async()=>({parameters:{retry_after:17}})};}});
 // Fake fetch avoids network/credentials; standard AbortSignal available in Node.
 if(typeof AbortSignal!=="undefined")assert((await send(event,"hello")).retryAfterSeconds===17,"429 respected");
 if(typeof Request!=="undefined"){
 let count=0;const secret="x".repeat(32),hook=createWebhook({secret,queue:{enqueue:async()=>{count++;return true;}}});
 const req=(s,b)=>new Request("https://example.invalid",{method:"POST",headers:{"X-Telegram-Bot-Api-Secret-Token":s},body:b});
 assert((await hook(req("bad",JSON.stringify(valid)))).status===403&&count===0,"secret");
 assert((await hook(req(secret,JSON.stringify(valid)))).status===200&&count===1,"durable enqueue");
 assert((await hook(req(secret,"x".repeat(65537)))).status===413&&count===1,"size limit");
 }
}
test('Tabloh Chat foundation contracts',()=>checks((value,message)=>assert.ok(value,message)));

test('Telegram transport supports legacy Workers and never follows redirects',async()=>{
 const event={channel:'telegram',actorId:'123',conversationId:'123'},token='123:'+'x'.repeat(25);
 let calls=0;
 const send=createTelegramTransport({token,fetcher:async(url,options)=>{calls++;assert.equal(options.redirect,'manual');return {status:200,ok:true,json:async()=>({ok:true})};}});
 assert.deepEqual(await send(event,'hello'),{status:'sent'});assert.equal(calls,1);
 const redirect=createTelegramTransport({token,fetcher:async(url,options)=>{assert.equal(options.redirect,'manual');return {status:302,ok:false,json:async()=>{throw Error('must not parse redirect');}};}});
 await assert.rejects(()=>redirect(event,'hello'),/telegram-redirect/);
});
