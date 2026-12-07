import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// The module's static version import starts a heartbeat timer, so test the guarded source without executing app startup.
const source=readFileSync(new URL('../assets/appcore-registered-accounts.mjs',import.meta.url),'utf8');
const ui=readFileSync(new URL('../src/app/06-install-and-settings.part',import.meta.url),'utf8');
const part=(first,last)=>ui.slice(ui.indexOf(first),ui.indexOf(last));
test('only new explicit app-account sign-ins are dispatched asynchronously from verified login',async()=>{
 assert.match(source,/enabled:true,webSiteKey:'[A-Za-z0-9_-]{40}'/);
 assert.match(ui,/await TablohDriveSession\.verifyGoogleCredential[\s\S]*await saveSetting\('googleProfile',profile\)[\s\S]*queueGoogleAccountRegistration\(/);
 assert.doesNotMatch(ui,/pendingRegisteredAccountAction|mountRegisteredAccountActions|registryAction/);
 const queue=new Function('initial','registry',part('function queueGoogleAccountRegistration','function mountGoogleAccountNotice')+'let uiGoogleProfile=initial,googleRegistryEpoch=1;return {send(input){queueGoogleAccountRegistration(input,registry)},invalidate(){++googleRegistryEpoch}};');
 let calls=[];
 const make=()=>Promise.resolve({executeRegisteredAccountAction:r=>{calls.push(r);return Promise.reject(Error('offline'))}});
 const profile={sub:'first',email:'test@example.test',emailVerified:true};
 const inFlight=queue(profile,make);
 const args={credential:'fresh',profile,epoch:1};
 inFlight.send({...args,appAccountSignIn:false});
 inFlight.send({...args,profile:{...profile,emailVerified:false},appAccountSignIn:true});
 inFlight.send({...args,appAccountSignIn:true});
 assert.equal(calls.length,0);
 await new Promise(setImmediate);
 assert.equal(calls.length,1);assert.equal(calls[0].credential,'fresh');assert.equal(calls[0].sub,'first');assert.equal(calls[0].action,'app-account-sign-in');assert.equal(calls[0].isCurrent(),true);
 inFlight.send({...args,appAccountSignIn:true});inFlight.invalidate();await new Promise(setImmediate);
 assert.equal(calls.length,1);assert.equal(calls[0].isCurrent(),false);
});
test('Web response must correspond to the button state to authorize sharing',()=>{
 const webStates=new WeakMap();
 const create=new Function('googleWebStates',part('function createGoogleWebAttempt','async function googleSignIn')+'return {createGoogleWebAttempt,readGoogleWebAttempt}')(webStates);
 const element={isConnected:true};
 const attempt=create.createGoogleWebAttempt(element,{},'abc123');webStates.set(element,'abc123');
 assert.equal(create.readGoogleWebAttempt({credential:'fresh',state:'abc123'},attempt).mayRegister(),true);
 assert.equal(create.readGoogleWebAttempt({credential:'fresh'},attempt).mayRegister(),false);
 assert.equal(create.readGoogleWebAttempt({credential:'old',state:'other-login'},attempt),null);
 const accepted=create.readGoogleWebAttempt({credential:'fresh',state:'abc123'},attempt);
 webStates.set(element,'replacement');
 assert.equal(accepted.mayRegister(),false);
 element.isConnected=false;
 assert.equal(create.readGoogleWebAttempt({credential:'fresh',state:'abc123'},attempt),null);
});
test('native registration does not block Google and Drive operations',()=>{
 const native=readFileSync(new URL('../src/native/android/AppCoreRegisteredAccountClient.java',import.meta.url),'utf8');assert.match(native,/ENABLED=true/);assert.match(native,/finally\{auth\.signOut\(\);\}/);
 const plugin=readFileSync(new URL('../src/native/android/TablohGooglePlugin.java',import.meta.url),'utf8');
 assert.match(plugin,/registeredAccountAction[\s\S]*?registryBusy\.compareAndSet/);
 assert.match(plugin,/app-account-sign-in/);assert.match(native,/\.put\("registrationAction","app-account-sign-in"\)/);assert.doesNotMatch(native,/\.put\("consent"/);
 assert.match(plugin,/authorizeDrive[\s\S]*?!busy\.compareAndSet/);
});
test('English and Arabic privacy disclosures describe on-device ownership and the account and separate optional Drive grant',()=>{
 const legal=readFileSync(new URL('../assets/legal.js',import.meta.url),'utf8');
 for(const term of ['Data ownership, storage and privacy','ملكية البيانات والتخزين والخصوصية','Previously linked accounts are not registered automatically','لا تُسجّل الحسابات المرتبطة سابقًا تلقائيًا','Firebase account identifier','معرّف حساب Firebase','AppCore.web@gmail.com']) assert.ok(legal.includes(term),term);
 assert.doesNotMatch(legal,/optional sharing checkbox|إذا فعّلت خيار المشاركة/);
});
test('verified Google identity must match current linked subject',()=>{
 const match=new Function(source.slice(source.indexOf('export function isSameGoogleAccount'),source.indexOf('async function webContext')).replace('export ','')+';return isSameGoogleAccount')();
 const user={isAnonymous:false,emailVerified:true,email:'Test@example.test',providerData:[{providerId:'google.com',uid:'sub1'}]};
 assert.equal(match(user,'sub1','test@example.test'),true);assert.equal(match(user,'sub2','test@example.test'),false);assert.equal(match({...user,emailVerified:false},'sub1','test@example.test'),false);
});

test('registry client does not expose deletion operations',()=>{assert.doesNotMatch(source,/registeredAccountDeletionMarkers|batch\.delete|\['share','delete'\]/);const native=readFileSync(new URL('../src/native/android/AppCoreRegisteredAccountClient.java',import.meta.url),'utf8');assert.doesNotMatch(native,/registeredAccountDeletionMarkers|boolean delete/);});

test('Web CSP permits App Check for the staged web candidate',()=>{const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];const directives=Object.fromEntries(csp.split(';').map(x=>x.trim().split(/\s+/)).filter(x=>x[0]).map(([k,...v])=>[k,v]));assert.ok(directives['script-src'].includes('https://www.google.com/recaptcha/'));assert.ok(directives['script-src'].includes('https://www.gstatic.com/recaptcha/'));assert.ok(directives['connect-src'].includes('https://firebaseappcheck.googleapis.com'));assert.ok(!directives['script-src'].includes("'unsafe-inline'"));assert.match(source,/enabled:true/)});

test('packaged routes use disclosed account creation, no checkbox or legacy upload, and do not register on Drive authorization',()=>{
 const packaged=readFileSync(new URL('../assets/app.js',import.meta.url),'utf8');
 const notice=part('function mountGoogleAccountNotice','async function settingsBackup');
 assert.ok(packaged.includes(notice));assert.match(notice,/name and email/);assert.match(notice,/Drive is optional/);assert.match(notice,/href="privacy\//);
 assert.doesNotMatch(notice,/type="checkbox"|without sharing/);
 assert.match(packaged,/mayRegister:active/);assert.match(packaged,/click_listener:[\s\S]*?googleSignInOptions=attempt/);
 assert.equal(ui.match(/queueGoogleAccountRegistration\(/g).length,2);
 assert.match(source,/registrationAction:'app-account-sign-in'/);
 assert.doesNotMatch(source,/consent:true/);
});
