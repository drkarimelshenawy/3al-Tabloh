const test=require('node:test'),assert=require('node:assert/strict'),api=require('../assets/google-drive-session.js');
const scope='https://www.googleapis.com/auth/drive.file';
function setup(){let owner='A',actual='A',calls=0,now=1e7;const s=api.createSession({getSubject:async()=>owner,authorize:async()=>{calls++;return {access_token:'token-'+calls,scope:'openid '+scope,expires_in:3600}},fetchImpl:async()=>({ok:true,json:async()=>({sub:actual})}),clock:()=>now});return {s,setOwner:v=>owner=v,setActual:v=>actual=v,calls:()=>calls,advance:v=>now+=v}}
test('verified subject and token reuse',async()=>{let q=setup();assert.equal((await q.s.token()).owner,'A');assert.equal((await q.s.token()).token,'token-1');assert.equal(q.calls(),1)});
test('expiry reauthorizes',async()=>{let q=setup();await q.s.token();q.advance(3600000);assert.equal((await q.s.token()).token,'token-2')});
test('wrong Google account cannot authorize Drive',async()=>{let q=setup();await q.s.token();q.setOwner('B');await assert.rejects(q.s.token());q.setActual('B');assert.equal((await q.s.token()).owner,'B')});
test('signed-out user cannot authorize',async()=>{let q=setup();q.setOwner(null);await assert.rejects(q.s.token());assert.equal(q.calls(),0)});
test('concurrent requests share authorization',async()=>{let q=setup();let [a,b]=await Promise.all([q.s.token(),q.s.token()]);assert.equal(a.token,b.token);assert.equal(q.calls(),1)});
test('401 invalidates cached token',async()=>{let q=setup();let a=await q.s.token();q.s.invalidate(a.token);assert.equal((await q.s.token()).token,'token-2')});
test('account change rejects old operation',async()=>{let q=setup(),a=await q.s.token();q.setOwner('B');await assert.rejects(q.s.assertOwner(a.owner,a.epoch))});
test('logout reset rejects previous epoch',async()=>{let q=setup(),a=await q.s.token();q.s.reset();await assert.rejects(q.s.assertOwner(a.owner,a.epoch));assert.equal((await q.s.token()).token,'token-2')});
test('strict Drive URL allowlist',()=>{assert.ok(api.validDriveUrl('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart'));assert.ok(api.validDriveUrl('https://www.googleapis.com/drive/v3/files/abc?alt=media'));assert.ok(!api.validDriveUrl('https://www.googleapis.com.evil.org/drive/v3/files'));assert.ok(!api.validDriveUrl('https://example.org/drive/v3/files'))});
