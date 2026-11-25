import test from 'node:test';
import assert from 'node:assert/strict';
import {checkOptionalRelease} from '../assets/appcore-release.mjs';
const doc=(code,extra={})=>({fields:{appId:{stringValue:'3al-tabloh'},mandatory:{booleanValue:false},code:{integerValue:String(code)},version:{stringValue:'1.0.4'},url:{stringValue:'https://example.org/release.apk'},...extra}});
const fetchImpl=body=>async()=>({ok:true,status:200,json:async()=>body});
test('reports only newer optional releases',async()=>{
 assert.equal((await checkOptionalRelease(100,{fetchImpl:fetchImpl(doc(101))})).code,101);
 assert.equal(await checkOptionalRelease(101,{fetchImpl:fetchImpl(doc(101))}),null);
});
test('rejects wrong project, mandatory update, and unsafe URL',async()=>{
 for(const extra of [{appId:{stringValue:'exmore'}},{mandatory:{booleanValue:true}},{url:{stringValue:'http://example.org/app.apk'}},{url:{stringValue:'https://user:pass@example.org/app.apk'}}])
  await assert.rejects(checkOptionalRelease(100,{fetchImpl:fetchImpl(doc(101,extra))}));
});
test('treats absent publication as no update',async()=>{
 assert.equal(await checkOptionalRelease(100,{fetchImpl:async()=>({status:404})}),null);
});
