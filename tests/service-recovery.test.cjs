const test=require('node:test'),assert=require('node:assert/strict');
const {allows,createOnline,retryRead}=require('../assets/service-recovery.js');
const flush=()=>new Promise(r=>setImmediate(r));
test('only active, visible, idle, nonstopped and safe connections can retry',()=>{
 const s={active:true,hidden:false,busy:false,stopped:false,unsafe:false};assert.equal(allows(s),true);
 for(const patch of [{active:false},{hidden:true},{busy:true},{stopped:true},{unsafe:true},{hidden:undefined}])assert.equal(allows({...s,...patch}),false);
});
test('online restores only registered eligible owners, coalesces repeats, rechecks consent and stops on pagehide',async()=>{
 let t=1,events={},enabled=true,calls=0,disabled=0;
 const win={document:{hidden:false},navigator:{onLine:true},addEventListener(n,f){events[n]=f}};
 const recovery=createOnline(win,()=>t);
 recovery.register('navigation',{allowed:()=>enabled,run:()=>{calls++}});
 recovery.register('media',{allowed:()=>false,run:()=>{disabled++}});
 events.online();events.online();await flush();assert.equal(calls,1);assert.equal(disabled,0);
 t+=30000;events.online();enabled=false;await flush();assert.equal(calls,1);
 t+=30000;enabled=true;win.document.hidden=true;events.online();await flush();assert.equal(calls,1);
 win.document.hidden=false;events.online();await flush();assert.equal(calls,2);
 t+=30000;events.pagehide();events.online();await flush();assert.equal(calls,2);
});
test('read recovery retries once, respects cancelled owner and never retries application errors',async()=>{
 let c=0;
 assert.equal(await retryRead(async()=>{if(++c===1)throw new TypeError('network');return 'ok'},{allowed:()=>true,wait:async()=>{}}),'ok');assert.equal(c,2);
 c=0; await assert.rejects(retryRead(async()=>{c++;throw Error('drive-account-changed')},{allowed:()=>true,wait:async()=>{}}));assert.equal(c,1);
 c=0;let active=true;await assert.rejects(retryRead(async()=>{c++;throw TypeError('network')},{allowed:()=>active,wait:async()=>{active=false}}));assert.equal(c,1);
});
