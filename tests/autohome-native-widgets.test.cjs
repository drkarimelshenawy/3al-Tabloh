'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {widgetData,fits,placement}=require('../cockpit/autohome-native-widgets.js');

test('widget resize honors provider minima and optional maxima',()=>{
 const p=widgetData({id:5,resizeMode:3,minWidth:150,minHeight:55,minResizeWidth:100,minResizeHeight:45,maxResizeWidth:320,maxResizeHeight:138});
 assert.equal(fits(p,100,45),true);
 assert.equal(fits(p,320,138),true);
 for(const [w,h] of [[97,100],[150,40],[322,138],[319,140],[NaN,100]])assert.equal(fits(p,w,h),false);
 assert.equal(fits({...p,maxResizeWidth:0,maxResizeHeight:undefined},500,210),true);
 assert.equal(fits({...p,maxResizeWidth:75},500,120),true,'bad maximum below the minimum cannot block all sizes');
 assert.equal(fits({...p,resizeMode:0},120,60),false,'fixed-axis widget uses the default minimum');
});
test('widget mount geometry never moves or scales a partly obscured tile',()=>{
 const viewport={width:400,height:800},stage={left:10,top:80,right:390,bottom:780};
 const rect={left:20,top:100,right:220,bottom:210,width:200,height:110};
 assert.deepEqual(placement(viewport,rect,stage),{left:20,top:100,width:200,height:110,viewportWidth:400});
 assert.equal(placement(viewport,{...rect,left:0,right:200},stage),null);
});

