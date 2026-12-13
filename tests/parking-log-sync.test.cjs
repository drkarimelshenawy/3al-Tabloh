'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs');
const {createEngine,cleanEntry,normalize}=require('../assets/parking-log.js');
const {createSession}=require('../assets/google-drive-session.js');
const scope='https://www.googleapis.com/auth/drive.file';
const profileA={sub:'account-a',email:'a@example.test'};
const profileB={sub:'account-b',email:'b@example.test'};
const base={latitude:30.05,longitude:31.24,accuracy:6,vehicleId:'garage-1',vehicleLabel:'سيارة اختبار',parkedAt:'2026-12-07T12:00:00.000Z'};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const response=(data,status=200)=>new Response(typeof data==='string'?data:JSON.stringify(data),{status});
function memory(profile=profileA){
 let stored=normalize(null);
 return {async store(fn,write){const copy=structuredClone(stored);const out=fn(copy,profile);if(write)stored=copy;return out},
  setProfile(x){profile=x},snapshot(){return structuredClone(stored)}};
}
function fakeDrive(){
 let next=0,loss=false,listFailure=false,multiple=false,hold=null;
 const drives=new Map(),stats={generated:[],uploads:[],downloaded:[],lists:0};
 const byOwner=owner=>{if(!drives.has(owner))drives.set(owner,new Map());return drives.get(owner)};
 async function request(raw,opts){
  const u=new URL(raw),owner=new Headers(opts.headers).get('authorization')?.replace(/^Bearer /,'');
  assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  if(u.hostname==='openidconnect.googleapis.com')return response({sub:owner});
  assert.equal(u.hostname,'www.googleapis.com');
  const files=byOwner(owner);
  if(u.pathname.endsWith('/generateIds')){const x='drive-file-'+(++next);stats.generated.push(x);return response({ids:[x]})}
  if(u.pathname.startsWith('/upload/')){
   const body=opts.body.split('\r\n'),metadata=JSON.parse(body[3]),payload=body[7];
   stats.uploads.push(metadata.id);
   if(hold)await hold(metadata,owner);
   if(files.has(metadata.id))return response({},409);
   files.set(metadata.id,{meta:{...metadata,ownedByMe:true,size:String(Buffer.byteLength(payload))},payload});
   if(loss){loss=false;throw Error('network lost after accepted write')}
   return response(files.get(metadata.id).meta);
  }
  if(u.pathname.endsWith('/files')){
   stats.lists++;
   assert.match(u.searchParams.get('q'),/'me' in owners/);
   if(listFailure)return response({},503);
   const values=[...files.values()].map(x=>x.meta);
   return multiple&&!u.searchParams.has('pageToken')?response({files:values.slice(0,1),nextPageToken:'rest'}):response({files:multiple?values.slice(1):values})
  }
  const row=files.get(u.pathname.split('/').pop());
  if(!row)return response({},404);
  if(u.searchParams.get('alt')==='media'){stats.downloaded.push(row.meta.id);return response(row.payload)}
  return response(row.meta);
 }
 return {request,stats,drives,failAfterCreate(){loss=true},failListing(x){listFailure=x},paginate(){multiple=true},hold(x){hold=x}};
}
function client(store,provider,params={}){
 let serial=0;const events=[],authorizations=[];
 const api=createEngine({store:store.store,sessionFactory:createSession,fetchImpl:provider.request,
  id:()=>`00000000-0000-4000-8000-${String((params.start||0)+(++serial)).padStart(12,'0')}`,
  emit:x=>events.push(x), online:params.online||(()=>true),getGrant:async (owner,interactive)=>{
   authorizations.push(interactive);
   if(params.getGrant)return params.getGrant(owner,interactive);
   return {access_token:owner.subject,scope,expires_in:120};
  }});
 return {api,events,authorizations};
}
test('offline save is durable; a retry syncs just once and a second device pulls the same parking',async()=>{
 const server=fakeDrive(),persist=memory();let connected=false;
 const a=client(persist,server,{online:()=>connected});
 await a.api.setEnabled(true);
 const row=await a.api.save(base);assert.equal(row.syncStatus,'pending');
 assert.equal((await a.api.list())[0].syncStatus,'pending');assert.equal(server.stats.uploads.length,0);
 assert.equal((await a.api.status()).pending,1);
 connected=true;
 await a.api.sync();await a.api.sync();await delay(5);
 assert.equal(server.stats.uploads.length,1);
 assert.deepEqual(a.events.find(x=>x.status==='synced').row,{...row,syncStatus:'synced'});
 const b=client(memory(),server);await b.api.setEnabled(true);
 assert.equal((await b.api.list()).length,0);
 await b.api.sync();assert.deepEqual(await b.api.list(),[{...row,syncStatus:'synced'}]);
 assert.equal(b.events.some(x=>x.reason==='pull'),true);
 const stored=server.drives.get('account-a').values().next().value;
 server.drives.set('account-b',new Map([[stored.meta.id,{...stored,meta:{...stored.meta,ownedByMe:false}}]]));
 const other=client(memory(profileB),server);await other.api.setEnabled(true);await other.api.sync();
 assert.deepEqual(await other.api.list(),[],'shared Drive records are not another account’s local history');
});
test('a lost upload response keeps a durable generated ID; 409 is verified without duplicates',async()=>{
 const server=fakeDrive(),persist=memory(),a=client(persist,server);
 await a.api.setEnabled(true);server.failAfterCreate();server.failListing(true);
 const row=await a.api.save(base);
 await a.api.sync();await delay(5);assert.equal((await a.api.list())[0].syncStatus,'pending');
 assert.ok(persist.snapshot().rows[0].driveId);assert.equal(server.stats.generated.length,1);
 server.failListing(false);
 const relaunched=client(persist,server);await relaunched.api.sync();
 assert.equal(new Set(server.stats.uploads).size,1);
 assert.equal(server.stats.generated.length,1);assert.ok(server.stats.downloaded.length);
 assert.equal((await relaunched.api.list())[0].id,row.id);
 assert.equal((await relaunched.api.list())[0].syncStatus,'synced');
});
test('linked by itself never enables sync or retroactively uploads local-only coordinates',async()=>{
 const server=fakeDrive(),persist=memory(),a=client(persist,server);
 const row=await a.api.save({...base,vehicleId:'',vehicleLabel:'',accuracy:null});
 assert.equal(row.syncStatus,'local');
 assert.deepEqual(await a.api.status(),{enabled:false,linked:true,pending:0});
 await a.api.sync();assert.equal(a.authorizations.length,0);
 await a.api.setEnabled(true);await a.api.sync();
 assert.equal(server.stats.uploads.length,0);assert.equal((await a.api.list())[0].accuracy,null);
});
test('account change during transmission cannot mark the old file synced or send data to a new account',async()=>{
 const server=fakeDrive(),persist=memory(),a=client(persist,server);
 let release;server.hold(()=>new Promise(r=>{release=r}));
 await a.api.setEnabled(true);await a.api.save(base);
 while(!release)await delay(1);
 persist.setProfile(profileB);release();
 await a.api.sync();await delay(3);
 assert.deepEqual(await a.api.list(),[]);assert.equal(server.drives.get('account-b')?.size||0,0);
 assert.equal(persist.snapshot().rows[0].syncStatus,'pending');
 assert.equal(a.events.some(x=>x.row?.syncStatus==='synced'),false);
});
test('blocked background authorization never launches interactive consent until explicitly requested',async()=>{
 const server=fakeDrive(),persist=memory(),a=client(persist,server,{getGrant:async(owner,interactive)=>{
  if(!interactive)throw Error('parking-authorization-required');
  return {access_token:owner.subject,scope,expires_in:120};
 }});
 await a.api.setEnabled(true);await a.api.save(base);
 await a.api.sync();
 assert.equal(server.stats.uploads.length,0);
 assert.equal((await a.api.list())[0].syncStatus,'pending');
 assert.equal(a.authorizations.some(Boolean),false);
 await a.api.sync({interactive:true});
 assert.equal((await a.api.list())[0].syncStatus,'synced');
 assert.equal(a.authorizations.at(-1),true);
});
test('native automatic access cannot start consent and parking settings stay outside backups',()=>{
 const native=fs.readFileSync('src/native/android/TablohGooglePlugin.java','utf8');
 const branch=native.slice(native.indexOf('Boolean.FALSE.equals(call.getBoolean("interactive"'),native.indexOf('Intent intent=new Intent(activity,TablohGoogleAuthorizationActivity.class)'));
 assert.match(branch,/grant\.hasResolution\(\).*reject/);assert.doesNotMatch(branch,/startActivity|\.launch\(/);
 const data=fs.readFileSync('assets/data-services.js','utf8');
 assert.match(data,/isParkingSetting=id=>id==='parkingLogV1'/);
 assert.match(data,/isLocalSetting=id=>isParkingSetting\(id\)/);
 assert.match(data,/keep=isParkingSetting\(key\)\|\|isOfflineRoadSetting\(key\)/);
 assert.match(data,/if\(!keep\)entry\.delete\(\)/);
});
test('location validation fails closed',()=>{
 assert.throws(()=>cleanEntry({...base,id:'not-a-uuid'}));
 assert.throws(()=>cleanEntry({...base,id:'00000000-0000-4000-8000-000000000001',longitude:400}));
});
