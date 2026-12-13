'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../design-studio');
const window={};vm.runInNewContext(fs.readFileSync(path.join(root,'production-art.js'),'utf8'),{window});const A=window.TablohProductionArt;
const t=(theme,mode='dark-blue',artwork=true)=>({theme,mode,artwork});
test('frame geometry follows face and avoids heavy minimal ornaments',()=>{
 assert.equal(A.frame('digital',t('future')),'future-octagon');
 assert.equal(A.frame('digital',t('luxury')),'digital-rect');
 assert.equal(A.frame('ring',t('future')),'signature-steel');
 assert.equal(A.frame('retro-analog',t('signature')),'retro-brass');
 assert.equal(A.frame('luxury-analog',t('future')),'luxury-gold');
 for(const face of ['minimal','hud','linear'])assert.equal(A.frame(face,t('motorsport')),null);
 assert.equal(A.frame('ring',t('minimal')),null);
});
test('contrast and power settings gate decorative art',()=>{
 assert.equal(A.frame('ring',t('signature','light')),null);
 assert.equal(A.frame('digital',t('future','light')),null);
 assert.equal(A.frame('retro-analog',t('retro','light')),'retro-brass');
 assert.equal(A.frame('ring',t('signature','amoled')),null);
 assert.equal(A.frame('ring',t('signature','dark-blue',false)),null);
 assert.equal(A.clock('minimal',t('signature')),null);
 assert.equal(A.clock('luxury',t('luxury','light')),null);
 assert.ok(A.clock('luxury',t('luxury')));
});
