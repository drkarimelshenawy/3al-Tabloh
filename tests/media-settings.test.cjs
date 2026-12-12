'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const media=require('../cockpit/media-settings.js');
test('preferences are normalised to the fields the app really stores',()=>{
 const prefs=media.normalizePrefs({mode:'nonsense',defaultApp:'  com.x  ',localOnly:'yes',driveLocalMuted:true,extra:'ignored'});
 assert.equal(prefs.mode,'auto');
 assert.equal(prefs.defaultApp,'com.x');
 assert.equal(prefs.localOnly,false);
 assert.equal(prefs.driveLocalMuted,true);
 assert.equal(Object.hasOwn(prefs,'extra'),false);
 assert.equal(media.KEY,'3al-tabloh:smart-media:v1');
});
test('the settings view lists only settings that exist',()=>{
 const view=media.settingsView({mode:'fixed',defaultApp:'com.spotify.music'},'en');
 assert.deepEqual(view.map(field=>field.key),['mode','defaultApp','localOnly','driveLocalMuted']);
 assert.equal(view[0].value,'fixed');
 assert.equal(view[0].options.length,3);
 assert.equal(view[1].value,'com.spotify.music');
 const ar=media.settingsView(null,'ar');
 assert.equal(ar[0].value,'auto');
});
test('the panel says which media settings do not exist yet',()=>{
 const en=media.absentSettings('en');
 assert.ok(en.some(line=>/Equaliser/.test(line)));
 assert.ok(en.some(line=>/Ducking depth applies to our own player only/.test(line)));
 assert.equal(media.absentSettings('ar').length,2);
});
test('diagnostics report state without secrets',()=>{
 const view=media.diagnosticsView({supported:true,session:{packageName:'com.spotify.music'},prefs:{mode:'auto'},
  lastError:{code:'no-session',at:Date.UTC(2026,11,10,9)},localSrc:true},'en');
 assert.equal(view.rows.length,5);
 assert.equal(view.rows[0].value,'available');
 assert.equal(view.rows[1].value,'com.spotify.music');
 const text=media.technicalSummary(view,'en');
 assert.match(text,/Media diagnostics/);
 assert.match(text,/No token, file path or full package list is included/);
 assert.doesNotMatch(text,/token=|password|\/storage\//i);
 assert.equal(media.technicalSummary(null,'ar'),'');
});
test('an unsupported build and no session read as unavailable, not as working',()=>{
 const view=media.diagnosticsView({supported:false},'ar');
 assert.equal(view.rows[0].value,'غير متاح');
 assert.equal(view.rows[1].value,'لا توجد');
 assert.equal(view.rows[4].value,'لا يوجد');
});
