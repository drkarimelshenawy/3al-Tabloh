import test from 'node:test';import assert from 'node:assert/strict';import {createHmac} from 'node:crypto';import {verifyInitData} from '../server/tabloh-chat/mini-auth.mjs';
test('Mini App signature, freshness and duplicate fields',()=>{
 const token='123:fake_test_token_for_unit_tests',now=1780000000000;const p=new URLSearchParams({auth_date:String(now/1000),user:JSON.stringify({id:123,first_name:'Test'}),query_id:'x'});
 const secret=createHmac('sha256','WebAppData').update(token).digest();
 const check=[...p].sort((a,b)=>a[0]<b[0]?-1:1).map(([k,v])=>k+'='+v).join('\n');p.set('hash',createHmac('sha256',secret).update(check).digest('hex'));
 assert.deepEqual(verifyInitData(p.toString(),token,now),{channel:'telegram',actorId:'123'});
 assert.equal(verifyInitData(p.toString(),token,now+301000),null);
 assert.equal(verifyInitData(p.toString(),token+'x',now),null);
 assert.equal(verifyInitData(p.toString()+'&user=%7B%7D',token,now),null);
 p.set('user',JSON.stringify({id:456}));assert.equal(verifyInitData(p.toString(),token,now),null);
});
