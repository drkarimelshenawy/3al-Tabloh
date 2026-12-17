'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const source=read('src/app/06-install-and-settings.part');
const about=source.slice(source.indexOf('function settingsAbout()'),source.indexOf('async function settingsPrivacyControls()'));
const privacy=source.slice(source.indexOf('async function settingsPrivacyControls()'));
const extract=privacy.split('\nfunction ')[0];
function ui(ar,native){
 let output,checks=0;
 const c=vm.createContext({currentLang:ar?'ar':'en',window:{TablohNativeApp:native},T:(a,b)=>ar?a:b,APP_VERSION:'1.0.8.4',esc:x=>x,drawerIcon:x=>'<svg aria-hidden="true" data-ico="'+x+'"></svg>',settingsBack:(title,html)=>output={title,html},bindLegalLinks:()=>checks++});
 vm.runInContext(about,c);c.settingsAbout();
 return {...output,checks};
}
test('Android About contains only customer information, verified update entry and usable support/legal links',()=>{
 const {title,html,checks}=ui(true,true);
 assert.equal(title,'حول التطبيق');assert.equal(checks,1);
 for(const value of ['1.0.8.4','#/settings/install','privacy/','terms/','mailto:AppCore.web@gmail.com'])assert.ok(html.includes(value),value);
 assert.match(html,/header-logo\.webp/);assert.match(html,/ka-dark\.webp/);assert.match(html,/ka-light\.webp/);
 assert.match(html,/#\/settings\/install\?from=about/);assert.match(html,/التحقق من وجود تحديثات/);
 assert.ok(html.indexOf('settings-about-version')<html.indexOf('settings-about-update'));
 assert.ok(html.indexOf('settings-about-update')<html.indexOf('about-tagline'));
 assert.ok(html.indexOf('settings-about-update')<html.indexOf('settings-about-credit'));
 assert.match(html,/class="settings-about-links" role="navigation"/);
 assert.match(html,/data-appcore-update/);
 assert.match(source,/if\(approved\)showRelease\(approved\);else if\(appCoreUpdateTask&&ongoing\(appCoreUpdateTask\.status\)\)showRelease\(appCoreUpdateTask\.release\);else void check\(\)/);
 const boot=read('src/app/09-reports-and-boot.part');
 assert.match(boot,/link&&window.TablohNativeApp===true\)\{event.preventDefault\(\);openAppCoreUpdate\(\)\}/);
 assert.doesNotMatch(html,/Firebase|pilot|تجريبي|تشخيص|إيقاف وحذف|notification/i);
});
test('English Web About retains legal actions but does not redirect into an Android-only update flow',()=>{
 const {title,html,checks}=ui(false,false);
 assert.equal(title,'About');assert.equal(checks,1);
 assert.match(html,/Privacy policy/);assert.match(html,/Support and contact/);
 assert.doesNotMatch(html,/#\/settings\/install|Firebase|pilot/i);
});
test('customer privacy rights remain accessible outside About and diagnostics stay opt-in',async()=>{
 let enabled=true,diagnostic=false;const calls=[];
 const control={textContent:'',disabled:true},status={textContent:''},button={textContent:'',disabled:true},out={textContent:''};
 const elements={settingsRegistryAction:control,settingsRegistryStatus:status,settingsDiagnostics:{querySelector:s=>s==='#settingsDiagAction'?button:out}};
 const c=vm.createContext({currentLang:'en',T:(_,b)=>b,drawerIcon:()=>'',TablohGarajProUI:{semanticIcon:()=>''},settingsBack:()=>{},document:{getElementById:key=>elements[key]},
 confirm:text=>{calls.push(text);return true},Capacitor:{isNativePlatform:()=>true,Plugins:{TablohAppCore:{
 registryStatus:async()=>({enabled}),registryConsent:async args=>{assert.equal(args.confirm,true);enabled=args.enabled;return {result:enabled?'accepted':'removed'}},
 diagnosticsStatus:async()=>({enabled:diagnostic}),diagnostics:async args=>{assert.equal(args.confirm,true);diagnostic=args.enabled;return {enabled:diagnostic}}
 }}}});
 vm.runInContext(extract,c);await c.settingsPrivacyControls();
 assert.match(control.textContent,/Stop and delete/);assert.match(button.textContent,/Allow diagnostics/);assert.equal(diagnostic,false);
 await control.onclick();assert.equal(enabled,false);assert.match(status.textContent,/deleted/);
 await button.onclick();assert.equal(diagnostic,true);assert.match(button.textContent,/Turn off/);
 assert.equal(calls.length,2);
 assert.match(read('src/app/01-foundation-routing.part'),/sub==='privacy-controls'/);
 assert.match(read('src/app/05-vehicle-profile.part'),/row\('privacy-controls','insurance',T\('الخصوصية والبيانات','Privacy and data'\)/);
 assert.match(read('index.html'),/assets\/settings-about\.css\?v=2/);
 assert.match(read('sw.js'),/assets\/settings-about\.css\?v=2/);
});
