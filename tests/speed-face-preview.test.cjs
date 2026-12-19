'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {face}=require('../cockpit/speed-face-preview.js');
test('go-to presentation categories differ while the legacy choice is translated',()=>{
 assert.deepEqual(face('analog'),{id:'pro-classic',kind:'art'});
 assert.deepEqual(face('luxury-analog'),{id:'road-sport',kind:'art'});
 assert.deepEqual(face('hud'),{id:'blue-hud',kind:'art'});
 assert.equal(face('theme').kind,'theme');
 assert.equal(face('sport-bar').kind,'linear');
 assert.equal(face('legacy-digital').kind,'digital');
 assert.equal(face('pro-minimal').kind,'minimal');
 assert.equal(face('egyptian-gt').kind,'art');
});
