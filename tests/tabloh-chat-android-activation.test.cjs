'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const prepare = fs.readFileSync(path.join(root, 'scripts/prepare-android.cjs'), 'utf8');
const settings = fs.readFileSync(path.join(root, 'src/app/06-install-and-settings.part'), 'utf8');
const nativePlugin = fs.readFileSync(path.join(root, 'src/native/android/TablohChatUploadPlugin.java'), 'utf8');

test('Android Tabloh Chat is enabled with the deployed HTTPS Worker by default', () => {
  assert.match(prepare, /process\.env\.TABLOH_CHAT_ORIGIN\s*\|\|\s*["']https:\/\/tabloh-chat\.dr-karimelshenawy\.workers\.dev["']/);
  assert.match(prepare, /meta name="tabloh-chat-origin"/);
  assert.match(prepare, /connect-src 'self'/);
  assert.match(settings, /meta\[name="tabloh-chat-origin"\]/);
  assert.match(settings, /function chatEndpoint\(\)/);
  assert.match(settings, /id="chatStart"/);
  assert.match(settings, /id="chatConfirm"/);
  assert.match(settings, /id="chatSync"/);
  assert.match(settings, /id="chatRevoke"/);
});

test('Android background upload uses the native opt-in WorkManager bridge', () => {
  assert.match(nativePlugin, /@CapacitorPlugin\(name="TablohChatUpload"\)/);
  assert.match(nativePlugin, /ExistingWorkPolicy\.REPLACE/);
  assert.match(nativePlugin, /@PluginMethod public void clear/);
});
