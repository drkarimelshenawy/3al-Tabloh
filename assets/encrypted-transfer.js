/* Encrypted transfer core: no storage access, no automatic import, no network. */
(function (root) {
  'use strict';
  const VERSION = 1, ITERATIONS = 310000, MAX_BYTES = 8 * 1024 * 1024;
  const encoder = new TextEncoder(), decoder = new TextDecoder('utf-8', { fatal: true });
  function bytesToBase64(bytes) {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    let s = ''; for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  }
  function base64ToBytes(value, expected) {
    if (typeof value !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error('Invalid transfer encoding');
    const bytes = typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(value, 'base64')) : Uint8Array.from(atob(value), c => c.charCodeAt(0));
    if (bytesToBase64(bytes) !== value || (expected && bytes.length !== expected)) throw new Error('Invalid transfer encoding');
    return bytes;
  }
  function checkPassword(password) {
    if (typeof password !== 'string' || password.length < 12 || password.length > 1024) throw new Error('Passphrase must contain 12–1024 characters');
  }
  async function derive(password, salt, usage, cryptoApi) {
    const material = await cryptoApi.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
    return cryptoApi.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
  }
  function getCrypto() {
    const api = root.crypto;
    if (!api || !api.subtle || !api.getRandomValues) throw new Error('WebCrypto unavailable');
    return api;
  }
  async function encrypt(payload, password) {
    checkPassword(password);
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Transfer payload must be an object');
    const plaintext = encoder.encode(JSON.stringify(payload));
    if (plaintext.length > MAX_BYTES) throw new Error('Transfer exceeds size limit');
    const api = getCrypto(), salt = api.getRandomValues(new Uint8Array(16)), iv = api.getRandomValues(new Uint8Array(12));
    const key = await derive(password, salt, 'encrypt', api);
    const encrypted = await api.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return JSON.stringify({ format: '3al-tabloh-encrypted-transfer', version: VERSION, kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, cipher: 'AES-256-GCM', salt: bytesToBase64(salt), iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(encrypted)) });
  }
  async function decrypt(fileText, password) {
    checkPassword(password);
    if (typeof fileText !== 'string' || fileText.length > MAX_BYTES * 2) throw new Error('Invalid transfer file size');
    let env;
    try { env = JSON.parse(fileText); } catch { throw new Error('Invalid transfer file'); }
    if (!env || env.format !== '3al-tabloh-encrypted-transfer' || env.version !== VERSION || env.kdf !== 'PBKDF2-SHA256' || env.iterations !== ITERATIONS || env.cipher !== 'AES-256-GCM') throw new Error('Unsupported transfer format');
    const salt = base64ToBytes(env.salt, 16), iv = base64ToBytes(env.iv, 12), ciphertext = base64ToBytes(env.ciphertext);
    if (ciphertext.length < 16 || ciphertext.length > MAX_BYTES + 16) throw new Error('Invalid ciphertext size');
    const api = getCrypto(), key = await derive(password, salt, 'decrypt', api);
    const plaintext = await api.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    const payload = JSON.parse(decoder.decode(plaintext));
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Invalid transfer payload');
    return payload; // Caller must show preview and require explicit confirmation before any write.
  }
  const exported = Object.freeze({ encrypt, decrypt });
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.AlTablohEncryptedTransfer = exported;
})(typeof globalThis !== 'undefined' ? globalThis : this);
