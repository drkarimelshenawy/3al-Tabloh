'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {normalizeTripMetadata,mirrorTripDecision}=require('../assets/trip-session.js');
test('finished trip metadata allows bounded optional category and notes and rejects unsafe or unknown input',()=>{
 assert.deepEqual(normalizeTripMetadata({purpose:'custom',categoryLabel:' Weekend ',notes:'  Note\nline  '}),{purpose:'custom',categoryLabel:'Weekend',notes:'Note\nline'});
 assert.deepEqual(normalizeTripMetadata({purpose:''}),{purpose:'',categoryLabel:'',notes:''});
 for(const purpose of ['personal','work','commute','errand','maintenance','other'])assert.equal(normalizeTripMetadata({purpose}).purpose,purpose);
 for(const value of [{purpose:'custom'},{purpose:'work',categoryLabel:'wrong'},{purpose:'custom',categoryLabel:'a'.repeat(61)},{purpose:'work',notes:'a'.repeat(401)},{purpose:'unknown'},{purpose:'work',notes:'a\u0000b'},{purpose:'custom',categoryLabel:'a\nb'},{purpose:'work',notes:3}])assert.throws(()=>normalizeTripMetadata(value),/invalid-trip-metadata/);
});
test('native mirror only replaces an older matching finished record and preserves conflicts',()=>{
 const native={id:'t',vehicleId:'a',phase:'finished',updatedAt:100};
 assert.equal(mirrorTripDecision(native,null),'copy');assert.equal(mirrorTripDecision(native,{...native}),'same');
 assert.equal(mirrorTripDecision(native,{...native,updatedAt:99}),'copy');
 assert.equal(mirrorTripDecision(native,{...native,updatedAt:101}),'conflict');
 assert.equal(mirrorTripDecision({...native,notes:'native'},{...native,notes:'restored'}),'conflict');
 assert.equal(mirrorTripDecision({...native,updatedAt:undefined},{...native,updatedAt:undefined}),'conflict');
 assert.equal(mirrorTripDecision(native,{...native,vehicleId:'b'}),'conflict');
 assert.equal(mirrorTripDecision(native,{...native,updatedAt:'99'}),'conflict');
 assert.equal(mirrorTripDecision({...native,phase:'running'},null),'reject');
});
test('native owner edits existing finished record atomically, while UI checks selection and version',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const service=read('src/native/android/TablohTripService.java'),method=service.slice(service.indexOf('static JSONObject editTripMetadata('),service.indexOf('static JSONObject fullTrip('));
 assert.ok(method.includes('synchronized (LOCK)'));assert.ok(method.includes('row.optLong("updatedAt",-1)!=expected'));
 assert.ok(method.includes('write(c,"trip-"+id+".json",row)'));assert.doesNotMatch(method,/write\(c,"active\.json"|appendPoint\(/);
 const ui=read('assets/trip-session.js');assert.ok(ui.includes('historyVehicle(selection)!==row.vehicleId'));assert.ok(ui.includes('expectedUpdatedAt:version'));
 assert.doesNotMatch(ui,/catch\{rows=nativeRows/);
 assert.ok(ui.includes('catch{nativeReadFailed=true}'));
 assert.ok(ui.includes('only this vehicle’s local copy is displayed.'));
 assert.ok(read('src/native/android/TablohTripPlugin.java').includes('@PluginMethod public void editTripMetadata(PluginCall call)'));
});
