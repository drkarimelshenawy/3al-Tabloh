import test from 'node:test';
import assert from 'node:assert/strict';
import {installVerifiedRelease} from '../assets/appcore-release.mjs';
const s=stringValue=>({stringValue}),i=n=>({integerValue:String(n)}),b=booleanValue=>({booleanValue});
const release={code:1000503,version:'1.0.5.3',url:'https://github.com/drkarimelshenawy/3al-Tabloh/releases/download/v1/app.apk',sha256:'a'.repeat(64),signerSha256:'b'.repeat(64),size:12345,revision:1};
const fields={schemaVersion:i(2),projectId:s('altabloh'),platform:s('android'),channel:s('production'),state:s('published'),revision:i(1),versionCode:i(release.code),minimumVersion:i(0),availableAt:i(0),mandatoryAt:i(0),size:i(release.size),versionName:s(release.version),sha256:s(release.sha256),signerSha256:s(release.signerSha256),mode:s('optional'),stopped:b(false),url:s(release.url)};
async function run({extra={},status='installer_opened',http=200,installed=1000502,native=true,fail=false}={}){
 const originalFetch=globalThis.fetch,originalCap=globalThis.Capacitor;let calls=0;
 globalThis.fetch=async url=>{assert.ok(url.endsWith('/simpleReleases/altabloh_android_production'));return {status:http,ok:http===200,json:async()=>({fields:{...fields,...extra}})}};
 globalThis.Capacitor={isNativePlatform:()=>native,Plugins:{App:{getInfo:async()=>({build:String(installed)})},TablohAppCore:{installVerifiedUpdate:async r=>{calls++;assert.deepEqual(r,{...release,confirm:true});if(fail)throw Error('native rejected');return {status}}}}};
 try{let result,error;try{result=await installVerifiedRelease(release)}catch(e){error=e}return {result,error,calls}}finally{globalThis.fetch=originalFetch;globalThis.Capacitor=originalCap;}
}
test('opens OS installer but does not report installation',async()=>{assert.deepEqual(await run(),{result:'installer_opened',error:undefined,calls:1})});
test('permission settings is not installation',async()=>{assert.equal((await run({status:'permission_required'})).result,'permission_required')});
for(const [name,options] of [['stopped',{extra:{stopped:b(true)}}],['changed revision',{extra:{revision:i(2)}}],['absent',{http:404}],['network denied',{http:403}],['already installed',{installed:1000503}],['web',{native:false}]])test(name+' prevents native handoff',async()=>{const r=await run(options);assert.ok(r.error);assert.equal(r.calls,0)});
test('native verification failure propagates',async()=>{const r=await run({fail:true});assert.ok(r.error);assert.equal(r.calls,1)});
test('unexpected installed response rejected',async()=>{const r=await run({status:'installed'});assert.ok(r.error);assert.equal(r.calls,1)});
