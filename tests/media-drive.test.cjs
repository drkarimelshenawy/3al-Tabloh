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
});test('the lock engages and releases on both sides of the speed threshold',()=>{
 assert.equal(drive.lock({speedKph:7}).locked,false);
 assert.equal(drive.lock({speedKph:8}).locked,true);
 assert.equal(drive.lock({speedKph:0,phase:'driving'}).locked,true);
 assert.equal(drive.lock({speedKph:120,phase:'parked'}).locked,true);
 assert.equal(drive.lock({speedKph:0,phase:'parked'}).locked,false);
});
test('the drive flag and the speed feed reach the lock',()=>{
 const fs=require('node:fs'),path=require('node:path');
 assert.equal(drive.phase({drivingSafety:'active'}),'driving');
 assert.equal(drive.phase({drivingSafety:'off'}),'parked');
 assert.equal(drive.phase(undefined),'parked');
 const card=drive.view({surface:'drive',track:{name:'Song'},playing:true,phase:drive.phase({drivingSafety:'active'}),speedKph:0,lang:'en'});
 assert.equal(card.lock.locked,true);
 const source=fs.readFileSync(path.join(__dirname,'..','cockpit','media-drive.js'),'utf8');
 assert.match(source,/addEventListener\('tabloh-speed'/);
 assert.match(source,/attributeFilter:\['data-driving-safety'\]/);
});
test('transport panel does not inject duplicate cards into fixed cockpit and standby layouts',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=name=>fs.readFileSync(path.join(__dirname,'..','cockpit',name),'utf8');
 const source=read('media-drive.js'),standby=read('autohome-standby.js'),smart=read('smart-media.js');
 assert.match(source,/getElementById\('media-transport'\)/);
 assert.doesNotMatch(source,/target\.host\.append|media-transport-autohome|media-transport-standby/);
 assert.match(standby,/actionTarget/);
 assert.match(standby,/\.auto-media/);
 assert.match(smart,/function showNativeLocal/);
});

test('shared cards disable unsupported transport actions and retain the driving lock',()=>{
 const card=drive.view({surface:'standby',track:{name:'Live radio'},capabilities:{canPlay:true,canPause:true,canNext:false,canPrevious:false,canSeek:false}});
 assert.equal(card.controls.find(c=>c.action==='next').disabled,true);
 assert.equal(drive.act(card,'next').allowed,false);
 assert.equal(drive.act(card,'play').allowed,true);
 const moving=drive.view({track:{name:'Song'},phase:'driving',capabilities:{canPlay:true,canSeek:true}});
 assert.equal(drive.act(moving,'seek').allowed,false);
});
