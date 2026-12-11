'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {open,EMPTY_MANIFEST,validateManifest}=require('../assets/tabloh-asset-manager.js');
const ORIGIN='https://approved.example.invalid', TAG='"fixture-v1"';
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3E0AAAAASUVORK5CYII=','base64'));
const sha=b=>createHash('sha256').update(b).digest('hex');
function row(extension={}){
 return {id:'sample-car',packageId:'sample-library',category:'vehicles',
  name:{ar:'صورة اختبار',en:'Test image'},description:{ar:'صورة أصلية للاختبار',en:'Original test fixture'},
  version:'1.0.0',minimumAppVersion:'1.1.4',url:ORIGIN+'/vehicle.png',bytes:png.length,
  sha256:sha(png),mime:'image/png',width:1,height:1,dependencies:[],license:'Public domain test fixture',
  source:'Tabloh generated fixture',updated:'2026-12-11',delivery:'downloadable',required:false,...extension};
}
const manifest=(...assets)=>({schema:1,revision:1,assets});
function memory(){
 const shared=new Map();
 return {get:async k=>shared.get(k),put:async(k,v)=>shared.set(k,v),delete:async k=>shared.delete(k)};
}
function fixtureResponse(url,{body=png,status=200,etag=TAG,range,mime='image/png',split=30}={}){
 const headers=new Headers({'content-type':mime,'content-length':String(body.length)});
 if(etag)headers.set('etag',etag);
 if(range)headers.set('content-range',range);
 const responseBody=new ReadableStream({start(c){c.enqueue(body.slice(0,split));c.enqueue(body.slice(split));c.close();}});
 return {url,headers,status,redirected:false,body:responseBody};
}
function manager(options={}){
 return open({manifest:manifest(row()),approvedOrigins:[ORIGIN],appVersion:'1.1.5',store:memory(),
  decoder:async()=>({width:1,height:1,close(){}}),fetcher:async url=>fixtureResponse(url),...options});
}
test('default catalogue has nothing to fetch and does not initialize existing app storage',async()=>{
 assert.equal(EMPTY_MANIFEST.assets.length,0);
 const x=open({appVersion:'1.1.5',fetcher(){assert.fail('nothing to fetch');}});
 assert.deepEqual(await x.list(),[]);
 await assert.rejects(x.download('sample-car'),{code:'unknown-asset'});
});
test('catalogue limits protect application compatibility, dependencies and allowed media',()=>{
 assert.doesNotThrow(()=>validateManifest(manifest(row()),[ORIGIN]));
 for(const asset of [row({mime:'text/plain'}),row({required:true}),row({width:9999}),row({delivery:'bundled'})]){
  assert.throws(()=>validateManifest(manifest(asset),[ORIGIN]),{code:'bad-asset'});
 }
 assert.throws(()=>validateManifest(manifest(row({url:'http://approved.example.invalid/vehicle.png'})),[ORIGIN]),{code:'unapproved-url'});
 assert.throws(()=>validateManifest(manifest(row({url:'https://another.example.invalid/vehicle.png'})),[ORIGIN]),{code:'unapproved-url'});
 assert.throws(()=>validateManifest(manifest(row({dependencies:['another-car']})),[ORIGIN]),{code:'bad-dependency'});
 assert.throws(()=>validateManifest(manifest(row(),row()),[ORIGIN]),{code:'bad-asset'});
});
test('actual download verifies bytes and identity before one atomic installed record',async()=>{
 const store=memory(),updates=[];
 const x=manager({store,fetcher:async(url,p)=>{
  assert.equal(p.redirect,'error');assert.equal(p.credentials,'omit');assert.deepEqual(p.headers,{});
  return fixtureResponse(url);
 }});
 assert.equal(await x.read('sample-car'),null);
 assert.equal((await x.info('sample-car')).status,'available');
 const done=await x.download('sample-car',{onProgress:p=>updates.push(p)});
 assert.equal(done.status,'installed');
 assert.equal((await x.read('sample-car')).size,png.length);
 assert.equal(updates.at(-1).percent,100);
 assert.equal((await store.get('sample-car')).partial,null);
});
test('bad update cannot replace the verified earlier asset',async()=>{
 const store=memory();
 await manager({store}).download('sample-car');
 const x=manager({store,manifest:manifest(row({version:'1.0.1',sha256:'0'.repeat(64)}))});
 await assert.rejects(x.download('sample-car'),{code:'hash-mismatch'});
 assert.equal((await x.info('sample-car')).installedVersion,'1.0.0');
 assert.equal(sha(new Uint8Array(await (await x.read('sample-car')).arrayBuffer())),sha(png));
});
test('explicit pause persists a strong-etag partial across manager reopen',async()=>{
 const store=memory(),paths=[];
 const x=manager({store});
 await assert.rejects(x.download('sample-car',{onProgress:p=>{if(p.percent<100)x.pause('sample-car');}}),{code:'download-paused'});
 assert.equal((await x.info('sample-car')).received,30);
 assert.equal(await x.read('sample-car'),null);
 const y=manager({store,fetcher:async(url,p)=>{
  paths.push(p.headers);
  return fixtureResponse(url,{body:png.slice(30),status:206,range:'bytes 30-'+(png.length-1)+'/'+png.length});
 }});
 assert.equal((await y.info('sample-car')).status,'paused');
 await y.download('sample-car');
 assert.deepEqual(paths,[{Range:'bytes=30-','If-Range':TAG}]);
 assert.equal((await y.info('sample-car')).status,'installed');
});
test('valid full refresh is accepted instead when the server does not provide the old partial',async()=>{
 const store=memory(),x=manager({store});
 await assert.rejects(x.download('sample-car',{onProgress:p=>{if(p.percent<100)x.pause('sample-car');}}),{code:'download-paused'});
 const y=manager({store,fetcher:async(url,p)=>{
  assert.equal(p.headers.Range,'bytes=30-');return fixtureResponse(url,{etag:'"fixture-v2"'});
 }});
 await y.download('sample-car');
 assert.equal((await y.info('sample-car')).received,png.length);
});
test('cancellation deletes the partial but preserves already verified bytes for another version',async()=>{
 const store=memory();
 await manager({store}).download('sample-car');
 const x=manager({store,manifest:manifest(row({version:'1.0.1'}))});
 await assert.rejects(x.download('sample-car',{onProgress:p=>{if(p.percent<100)void x.cancel('sample-car');}}),{code:'download-cancelled'});
 assert.equal((await x.info('sample-car')).installedVersion,'1.0.0');
 assert.equal((await store.get('sample-car')).partial,null);
});
test('wrong media metadata is rejected, without retaining staged content',async()=>{
 const store=memory();
 await assert.rejects(manager({store,fetcher:async url=>fixtureResponse(url,{mime:'text/plain'})}).download('sample-car'),{code:'wrong-content-type'});
 await assert.rejects(manager({store,manifest:manifest(row({width:2}))}).download('sample-car'),{code:'wrong-image-type'});
 assert.equal(await manager({store}).read('sample-car'),null);
});
test('unsupported app version, low storage and unavailable wifi are not guessed or fetched',async()=>{
 const fetcher=()=>assert.fail('should not fetch');
 await assert.rejects(manager({appVersion:'1.1.3',fetcher}).download('sample-car'),{code:'incompatible'});
 await assert.rejects(manager({availableBytes:async()=>1,fetcher}).download('sample-car'),{code:'storage-full'});
 await assert.rejects(manager({fetcher}).download('sample-car',{wifiOnly:true}),{code:'wifi-status-unavailable'});
 await assert.rejects(manager({wifiStatus:async()=>false,fetcher}).download('sample-car',{wifiOnly:true}),{code:'wifi-required'});
});
test('protected and depended-on items cannot be deleted, and prior versions are retained',async()=>{
 const store=memory(),a=row(),b=row({id:'second-car',dependencies:[a.id]});
 const x=manager({store,manifest:manifest(a,b)});
 await assert.rejects(x.download(b.id),{code:'dependency-not-installed'});
 await x.download(a.id);await x.download(b.id);
 await assert.rejects(x.remove(a.id),{code:'asset-in-use'});
 await assert.rejects(x.remove(b.id,{protectedIds:[b.id]}),{code:'asset-in-use'});
 await x.remove(b.id);await x.remove(a.id);
 assert.equal(await x.read(a.id),null);
});

test('a paused manager can release even a fetch adapter that ignores abort signals',async()=>{
 let requested;
 const began=new Promise(resolve=>{requested=resolve;});
 const x=manager({fetcher:()=>{requested();return new Promise(()=>{});}});
 const transfer=x.download('sample-car');
 await began;
 assert.equal(x.pause('sample-car'),true);
 await assert.rejects(transfer,{code:'download-paused'});
 assert.equal((await x.info('sample-car')).status,'available');
});
test('same-version digest conflicts and catalogue downgrade cannot replace an installed asset',async()=>{
 const store=memory(),v2=manifest(row({version:'1.1.0'}));
 await manager({store,manifest:v2}).download('sample-car');
 const old=manager({store,fetcher:()=>assert.fail('downgrade should not fetch')});
 assert.equal((await old.info('sample-car')).status,'newer-installed');
 await assert.rejects(old.download('sample-car'),{code:'newer-installed'});
 const conflict=manager({store,manifest:manifest(row({version:'1.1.0',sha256:'0'.repeat(64)})),fetcher:()=>assert.fail('conflict should not fetch')});
 assert.equal((await conflict.info('sample-car')).status,'version-conflict');
 await assert.rejects(conflict.download('sample-car'),{code:'version-conflict'});
 assert.equal((await store.get('sample-car')).verified.sha256,sha(png));
});
