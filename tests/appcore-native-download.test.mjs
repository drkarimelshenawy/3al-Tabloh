import test from 'node:test';
import assert from 'node:assert/strict';
import {downloadVerifiedRelease} from '../assets/appcore-release.mjs';
const s=stringValue=>({stringValue}),i=n=>({integerValue:String(n)}),b=booleanValue=>({booleanValue});
const release={code:1000503,version:'1.0.5.3',url:'https://github.com/drkarimelshenawy/3al-Tabloh/releases/download/v1/app.apk',sha256:'a'.repeat(64),signerSha256:'b'.repeat(64),size:12345,revision:1};
const fields={schemaVersion:i(2),projectId:s('altabloh'),platform:s('android'),channel:s('production'),state:s('published'),revision:i(1),versionCode:i(release.code),minimumVersion:i(0),availableAt:i(0),mandatoryAt:i(0),size:i(release.size),versionName:s(release.version),sha256:s(release.sha256),signerSha256:s(release.signerSha256),mode:s('optional'),stopped:b(false),url:s(release.url)};
async function scenario({stopAt=0,badResult=false,absentAt=0,wrongRelease=false}={}){
 const oldFetch=globalThis.fetch,oldCap=globalThis.Capacitor;let calls=0,downloads=0,removed=0,emit;const progress=[];
 globalThis.fetch=async url=>{assert.ok(url.endsWith('/simpleReleases/altabloh_android_production'));calls++;if(calls===absentAt)return {status:404,ok:false};return {ok:true,status:200,json:async()=>({fields:{...fields,stopped:b(calls===stopAt)}})}};
 globalThis.Capacitor={isNativePlatform:()=>true,Plugins:{App:{getInfo:async()=>({build:'1000502'})},TablohAppCore:{addListener:async(name,fn)=>{assert.equal(name,'updateDownloadProgress');emit=fn;return {remove:async()=>{removed++}}},downloadVerifiedUpdate:async r=>{downloads++;assert.equal(r.confirm,true);assert.equal(r.sha256,release.sha256);emit({sha256:'wrong',downloaded:1,total:release.size});emit({sha256:r.sha256,downloaded:1,total:release.size});return {verified:!badResult,sha256:r.sha256,code:r.code,size:r.size}}}}};
 try{let result,error;try{result=await downloadVerifiedRelease(wrongRelease?{...release,revision:2}:release,(n,total)=>progress.push([n,total]))}catch(e){error=e}return {result,error,calls,downloads,removed,progress};}finally{globalThis.fetch=oldFetch;globalThis.Capacitor=oldCap;}
}
test('approved policy is checked twice and progress filters unrelated events',async()=>{const r=await scenario();assert.equal(r.result.verified,true);assert.equal(r.calls,2);assert.equal(r.downloads,1);assert.equal(r.removed,1);assert.deepEqual(r.progress,[[1,release.size]])});
test('stopped policy prevents native download',async()=>{const r=await scenario({stopAt:1});assert.ok(r.error);assert.equal(r.downloads,0)});
test('stop during transfer prevents success',async()=>{const r=await scenario({stopAt:2});assert.ok(r.error);assert.equal(r.downloads,1);assert.equal(r.removed,1)});
test('missing policy never falls back during download',async()=>{const r=await scenario({absentAt:1});assert.ok(r.error);assert.equal(r.downloads,0)});
test('native verification failure removes listener',async()=>{const r=await scenario({badResult:true});assert.ok(r.error);assert.equal(r.removed,1)});
test('changed revision rejects stale selection',async()=>{const r=await scenario({wrongRelease:true});assert.ok(r.error);assert.equal(r.downloads,0)});
