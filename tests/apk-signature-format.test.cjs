'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const expected='a'.repeat(64),other='b'.repeat(64);
test('APK signer verification accepts SDK and Termux labels, rejects mismatch and verifier failure',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tabloh-signer-'));
 const mock=path.join(dir,'apksigner');
 try{
    fs.writeFileSync(mock, '#!/bin/sh\nprint'+'f "%s\\n" "$MOCK_CERT_OUTPUT"\nexit "$MOCK_CERT_EXIT"\n', {mode:0o700});
  const run=(output,exit='0')=>spawnSync('bash',['scripts/verify-apk-signature.sh','dummy.apk'],{encoding:'utf8',env:{...process.env,APKSIGNER:mock,EXPECTED_SIGNER_SHA256:expected,MOCK_CERT_OUTPUT:output,MOCK_CERT_EXIT:exit}}).status;
  assert.equal(run('Signer #1 certificate SHA-256 digest: '+expected),0);
  assert.equal(run('V3.0 Signer: certificate SHA-256 digest: '+expected.toUpperCase()),0);
  assert.equal(run('V2 Signer: certificate SHA-256 digest: '+expected+'\nV3.0 Signer: certificate SHA-256 digest: '+expected),0);
  assert.notEqual(run('V3.0 Signer: certificate SHA-256 digest: '+other),0);
  assert.notEqual(run('Signer #1 certificate SHA-256 digest: '+expected+'\nSigner #2 certificate SHA-256 digest: '+other),0);
  assert.notEqual(run('no digest'),0);
  assert.notEqual(run('V3.0 Signer: certificate SHA-256 digest: '+expected,'1'),0);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
