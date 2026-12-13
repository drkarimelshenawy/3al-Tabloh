'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {reviewTarget,openReview}=require('../cockpit/automation-center.js');
test('review actions are fixed local destinations and require live consent',()=>{
 assert.equal(reviewTarget('suggest.health'),'phase08-system-health');
 assert.equal(reviewTarget('suggest.parking'),'tripTrackingPanel');
 assert.equal(reviewTarget('suggest.maps'),'navigationPanel');
 for(const x of ['constructor','__proto__','https://example.com','finish','clear-dtc'])assert.equal(reviewTarget(x),null);
 const parent={tagName:'DETAILS',open:false,hidden:false,parentElement:null},child={tagName:'DETAILS',open:false,hidden:false,isConnected:true,parentElement:parent,querySelector:()=>null};
 const doc={getElementById:id=>id==='phase08-system-health'?child:null};
 assert.equal(openReview(doc,'suggest.health',()=>false),false);assert.equal(child.open,false);
 assert.equal(openReview(doc,'suggest.health',()=>true),true);assert.equal(parent.open,true);assert.equal(child.open,true);
 child.open=false;parent.hidden=true;assert.equal(openReview(doc,'suggest.health',()=>true),false);assert.equal(child.open,false);
 assert.equal(openReview(doc,'suggest.maps',()=>true),false);
});
