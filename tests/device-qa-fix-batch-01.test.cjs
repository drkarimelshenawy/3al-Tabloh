'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('vehicle and trip controls',()=>{const css=read('cockpit/precision-ui.css');assert.ok(css.includes('.vehicle-open {position:static'));assert.ok(css.includes('.auto-signals {display:flex;justify-self:center'));assert.ok(read('cockpit/drive-runtime.js').includes("trips:'tripTrackingPanel'"));assert.ok(read('assets/trip-session.js').includes("mount.id='tripTrackingPanel'"))});
test('media and launcher settings reachable',()=>{const m=read('cockpit/smart-media.js'),u=read('cockpit/precision-ui.js');assert.ok(m.includes('Empty Play opens the source picker'));assert.ok(m.includes('[data-auto-action="media"]'));assert.ok(u.includes("settingsTarget.dataset.autoAction='settings'"));assert.ok(u.includes('precision-media-metadata'))});
test('hidden protection and per vehicle OBD state',()=>{const h=read('cockpit/hidden-apps.js'),o=read('cockpit/obd-transports.js');assert.ok(h.includes('protection-status-unavailable'));assert.ok(h.includes('mark!==generation'));assert.ok(o.includes('clearDevices();reconnect.checked=false'));assert.match(o,/diagnosticButton\.disabled=!connected\|\|busy\|\|live\|\|closing\|\|locked/);assert.doesNotMatch(o,/clearButton|diagnostic\('04'/)});
test('navigation delegates permission to the shared GPS session and driving safety retains user preferences',()=>{
 const navigation=read('cockpit/hybrid-navigation.js'),gps=read('cockpit/gps-speed.js'),safety=read('cockpit/driving-safety.js');
 assert.match(navigation,/gps\.acquireNavigation\(prompt\)/);
 assert.doesNotMatch(navigation,/\.requestPermissions\(/);
 assert.match(gps,/try\{permission=await plugin\.requestPermissions/);
 assert.ok(safety.includes('prefs.enabled|| (prefs.automatic&&state.active)'));
 assert.ok(!safety.includes('prefs.enabled=state.active'));
});
