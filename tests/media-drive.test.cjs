'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const drive=require('../cockpit/media-drive.js');
test('the driving lock keeps the transport to the large controls',()=>{
 const moving=drive.lock({phase:'driving'});
 assert.equal(moving.locked,true);
 assert.deepEqual(moving.allowed,['play','pause','next']);
 assert.deepEqual(moving.blocked,['previous','seek','queue']);
 const fast=drive.lock({speedKph:40});
 assert.equal(fast.locked,true);
 const parked=drive.lock({phase:'parked',speedKph:0});
 assert.equal(parked.locked,false);
 assert.equal(parked.allowed.includes('seek'),true);
});
test('the media card reads one controller and has an honest empty state',()=>{
 const empty=drive.view({surface:'drive',track:null,playing:false},);
 assert.equal(empty.empty,true);
 assert.match(empty.title,/مفيش/);
 assert.equal(empty.playing,false);
 assert.equal(drive.act(empty,'play').allowed,false);
 const card=drive.view({surface:'standby',track:{name:'Song'},playing:true,phase:'driving',lang:'en'});
 assert.equal(card.empty,false);
 assert.equal(card.title,'Song');
 assert.equal(card.playing,true);
 assert.equal(card.lock.locked,true);
 assert.equal(drive.act(card,'next').allowed,true);
 assert.equal(drive.act(card,'seek').allowed,false);
});
test('the three surfaces all render from the same view shape',()=>{
 for(const surface of drive.SURFACES){
  const card=drive.view({surface,track:{name:'Song'},playing:false,lang:'en'});
  assert.equal(card.surface,surface);
  assert.ok(card.controls.length>=3);
  assert.ok(card.controls.every(control=>typeof control.label==='string'));
 }
});