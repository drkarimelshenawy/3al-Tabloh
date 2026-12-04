const test=require('node:test');
const assert=require('node:assert/strict');
const {projectRoute}=require('../cockpit/drive-route-card.js');
test('route card keeps north up, aspect ratio and real endpoint order',()=>{
 const route=projectRoute([{lat:30,lon:31},{lat:30.2,lon:31.08},{lat:30.1,lon:31.13}]);
 assert.equal(route.length,3);
 assert.ok(route[0][0]<route[2][0]);
 assert.ok(route[1][1]<route[2][1]&&route[2][1]<route[0][1]);
 assert.ok(route.every(([x,y])=>x>=17&&x<=223&&y>=11&&y<=89));
});
test('route card does not draw placeholder directions for invalid data',()=>{
 for(const points of [null,[],[{lat:30,lon:31}],[{lat:30,lon:31},{lat:30,lon:31}],[{lat:30,lon:31},{lat:90.1,lon:0}],[{lat:'30',lon:31},{lat:30,lon:32}]])assert.deepEqual(projectRoute(points),[]);
});
test('route projection bounds DOM work and retains both endpoints',()=>{
 const points=Array.from({length:1230},(_,i)=>({lat:30+i/1000000,lon:31+i/100000}));
 const route=projectRoute(points);
 assert.ok(route.length<=120);
 assert.ok(route.at(-1)[0]>route[0][0]);
 assert.equal(route[0][0],projectRoute([points[0],points.at(-1)])[0][0]);
});
