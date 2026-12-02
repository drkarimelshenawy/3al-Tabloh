import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// The module's static version import starts a heartbeat timer, so test the guarded source without executing app startup.
const source=readFileSync(new URL('../assets/appcore-registered-accounts.mjs',import.meta.url),'utf8');
test('web candidate is enabled only for web; normal Google login does not send identity',()=>{
 assert.match(source,/enabled:true,webSiteKey:'[A-Za-z0-9_-]{40}'/);
 const ui=readFileSync(new URL('../src/app/06-install-and-settings.part',import.meta.url),'utf8');
 assert.match(ui,/if\(options\.registryAction\)/);assert.match(ui,/action!==pendingRegisteredAccountAction/);
 assert.match(ui,/p\.sub!==current\.sub/);assert.match(ui,/pendingRegisteredAccountAction=null/);
 const native=readFileSync(new URL('../src/native/android/AppCoreRegisteredAccountClient.java',import.meta.url),'utf8');assert.match(native,/ENABLED=false/);assert.match(native,/finally\{auth\.signOut\(\);\}/);
});
test('verified Google identity must match current linked subject',()=>{
 const match=new Function(source.slice(source.indexOf('export function isSameGoogleAccount'),source.indexOf('async function webContext')).replace('export ','')+';return isSameGoogleAccount')();
 const user={isAnonymous:false,emailVerified:true,email:'Test@example.test',providerData:[{providerId:'google.com',uid:'sub1'}]};
 assert.equal(match(user,'sub1','test@example.test'),true);assert.equal(match(user,'sub2','test@example.test'),false);assert.equal(match({...user,emailVerified:false},'sub1','test@example.test'),false);
});

test('registry client does not expose deletion operations',()=>{assert.doesNotMatch(source,/registeredAccountDeletionMarkers|batch\.delete|\['share','delete'\]/);const native=readFileSync(new URL('../src/native/android/AppCoreRegisteredAccountClient.java',import.meta.url),'utf8');assert.doesNotMatch(native,/registeredAccountDeletionMarkers|boolean delete/);});

test('Web CSP permits App Check for the staged web candidate',()=>{const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];const directives=Object.fromEntries(csp.split(';').map(x=>x.trim().split(/\s+/)).filter(x=>x[0]).map(([k,...v])=>[k,v]));assert.ok(directives['script-src'].includes('https://www.google.com/recaptcha/'));assert.ok(directives['script-src'].includes('https://www.gstatic.com/recaptcha/'));assert.ok(directives['connect-src'].includes('https://firebaseappcheck.googleapis.com'));assert.ok(!directives['script-src'].includes("'unsafe-inline'"));assert.match(source,/enabled:true/);assert.match(source,/!globalThis\.Capacitor\?\.isNativePlatform\?\.\(\)/);assert.match(source,/globalThis\.TablohNativeApp!==true/)});
