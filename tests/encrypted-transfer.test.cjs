'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const transfer = require('../assets/encrypted-transfer.js');
const pass = 'a-long-test-passphrase-123';
test('encrypted file roundtrip preserves Unicode and nested records without persisting', async () => {
  const source = { schema: 6, vehicles: [{ name: 'سيارتي', mileage: 12345 }], settings: { consent: false } };
  const file = await transfer.encrypt(source, pass);
  assert.notEqual(file.includes('سيارتي'), true);
  assert.deepEqual(await transfer.decrypt(file, pass), source);
  assert.notEqual((await transfer.encrypt(source, pass)), file, 'fresh salt and IV required');
});
test('wrong password and tampered ciphertext fail closed', async () => {
  const file = await transfer.encrypt({ vehicles: [] }, pass);
  await assert.rejects(transfer.decrypt(file, 'different-password-123'));
  const env = JSON.parse(file);
  const raw = Buffer.from(env.ciphertext, 'base64'); raw[0] ^= 1;
  env.ciphertext = raw.toString('base64');
  await assert.rejects(transfer.decrypt(JSON.stringify(env), pass));
});
test('rejects unsupported versions, invalid encodings and short passphrases', async () => {
  await assert.rejects(transfer.encrypt({}, 'short'));
  const env = JSON.parse(await transfer.encrypt({}, pass));
  env.version = 2;
  await assert.rejects(transfer.decrypt(JSON.stringify(env), pass), /Unsupported/);
  env.version = 1; env.iv = 'invalid!';
  await assert.rejects(transfer.decrypt(JSON.stringify(env), pass), /encoding/);
});
test('rejects non-object payloads and oversized files', async () => {
  await assert.rejects(transfer.encrypt([], pass));
  await assert.rejects(transfer.decrypt('x'.repeat(17 * 1024 * 1024), pass));
});
