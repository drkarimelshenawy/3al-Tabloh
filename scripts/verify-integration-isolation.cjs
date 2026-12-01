'use strict';
// Opt-in release gate: existing tracked files outside the allowlist must stay byte-identical.
const {execFileSync}=require('node:child_process');
const BASE='ff6e3221aa0a7704d820fcf12125b197f6711866';
const allowed=new Set(['.github/workflows/qa-signed-smart-cockpit.yml','src/native/android/TablohMediaListenerService.java','src/native/android/TablohIntegrationPolicy.java','src/native/android/TablohIntegrationPlugin.java','scripts/configure-drive-launcher.cjs','src/native/native-platform.js','cockpit/integration-lab.js','cockpit/integration-lab.css','cockpit/integration-live.js','cockpit/integration-live.css','cockpit/smart-media.js','cockpit/sovereign-ui.js','tests/cockpit-stability.test.cjs','tests/functional-closure-browser.cjs','tests/fixtures/functional-closure/integration.html','cockpit/gps-speed.js','assets/trip-session.js','cockpit/cockpit-v4.js','cockpit/cockpit-v4.css','tests/cockpit-v4.test.cjs','tests/integration-live.test.cjs','scripts/prepare-android.cjs','tests/integration-v3.test.cjs','tests/IntegrationPolicyHostTest.java','scripts/verify-integration-isolation.cjs','docs/smart-integration-v3-lab.md','package.json','sw.js','src/app/01-foundation-routing.part','assets/app.js','assets/appcore-pair.mjs','assets/telemetry.js']);
const changed=execFileSync('git',['diff','--name-only','--no-renames',BASE,'--'],{encoding:'utf8'}).trim().split('\n').filter(Boolean);
const rejected=changed.filter(p=>!allowed.has(p));
if(rejected.length)throw Error('Unexpected change outside Integration V3 isolation: '+rejected.join(', '));
// Only the exact new-dialog Android Back guard may differ in the native platform layer.
const nativeFile='src/native/native-platform.js';
const originalNative=execFileSync('git',['show',BASE+':'+nativeFile],{encoding:'utf8'});
const currentNative=require('node:fs').readFileSync(nativeFile,'utf8');
const expectedNative=originalNative.replace('    const close = backTarget();',"    // Experimental Integration V3 dialog only; leave every existing Back path unchanged.\n    const labClose = d.querySelector('#tabloh-integration-lab[open] header button,#tabloh-integration-nav[open] .precision-action-close');\n    if (labClose) { labClose.click(); return 'integration-lab'; }\n    const close = backTarget();");
if(currentNative!==expectedNative)throw Error('Unexpected changes in native platform layer');
// Release metadata may change only in the approved markers, never other logic.
const markers={
 'package.json':s=>s.replace(/"version": "[\d.]+"/,'"version": "VERSION"').replace(/"cacheRevision": \d+/,'"cacheRevision": REVISION'),
 'sw.js':s=>s.replace(/\/\* v[\d.]+:/,'/* vVERSION:').replace(/const CACHE='3al-tabloh-v[\d.]+-r\d+'/,"const CACHE='VERSION'"),
 'src/app/01-foundation-routing.part':s=>s.replace(/const APP_VERSION='[\d.]+';/,"const APP_VERSION='VERSION';"),
 'assets/app.js':s=>s.replace(/const APP_VERSION='[\d.]+';/,"const APP_VERSION='VERSION';"),
 'assets/appcore-pair.mjs':s=>s.replace(/const webVersion='[\d.]+';/,"const webVersion='VERSION';"),
 'assets/telemetry.js':s=>s.replace(/const VERSION='[\d.]+',/,"const VERSION='VERSION',")
};
for(const p of changed.filter(p=>markers[p])){
 const original=execFileSync('git',['show',BASE+':'+p],{encoding:'utf8'}),current=require('node:fs').readFileSync(p,'utf8');
 if(markers[p](original)!==markers[p](current))throw Error('Non-version logic changed in '+p);
}
console.log('PASS: integration isolation; '+changed.length+' permitted paths; all existing other tracked files unchanged.');
