const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const api=require('../assets/google-drive-session.js');
const now=Date.parse('2026-12-01T12:00:00Z'),seconds=now/1000,claims={aud:'test-client',iss:'https://accounts.google.com',sub:'12345',iat:seconds-10,exp:seconds+100,nonce:'n'};
test('claims validate identity, expiry and nonce',()=>{assert.equal(api.validateIdentityClaims(claims,'test-client','n',now),claims);for(const patch of [{aud:'other'},{iss:'https://example.org'},{sub:''},{exp:seconds},{iat:seconds+100},{nonce:'other'},{exp:seconds+90000}])assert.throws(()=>api.validateIdentityClaims({...claims,...patch},'test-client','n',now))});
test('real RSA signature verification and altered claims rejection',async()=>{
 const {publicKey,privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048}),kid='test-key',jwk={...publicKey.export({format:'jwk'}),kid,alg:'RS256',use:'sig'};
 const enc=v=>Buffer.from(JSON.stringify(v)).toString('base64url'),header=enc({alg:'RS256',kid}),body=enc(claims),signature=crypto.sign('RSA-SHA256',Buffer.from(header+'.'+body),privateKey).toString('base64url');
 const opts={now,cryptoImpl:crypto.webcrypto,fetchImpl:async()=>({ok:true,json:async()=>({keys:[jwk]})})};
 assert.equal((await api.verifyGoogleCredential(header+'.'+body+'.'+signature,'test-client','n',opts)).sub,'12345');
 await assert.rejects(api.verifyGoogleCredential(header+'.'+enc({...claims,sub:'99999'})+'.'+signature,'test-client','n',opts));
});
