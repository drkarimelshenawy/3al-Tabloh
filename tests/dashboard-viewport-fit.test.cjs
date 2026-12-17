'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {plan,fitDashboardTracks}=require('../cockpit/pro-layout.js');
test('bounded tracks preserve each theme layout and every planned control row',()=>{
 for(const layout of ['navigation','hybrid','digital','obsidian','silver-light','titanium-metal','focus','on-the-road'])for(const wide of [false,true]){
  const t=plan({layout,cards:{trip:true,media:true,obd:true,maintenance:true},emphasis:'map'},{wide,available:['trip','media','obd','maintenance'],guide:true});
  const fit=fitDashboardTracks(t,{wide,emphasis:'map'});
  assert.equal((fit.match(/minmax\(/g)||[]).length,(t.areas.match(/"[^"]+"/g)||[]).length,layout);
  assert.ok(!fit.includes('max-content')&&!fit.includes('svh'));
  if(t.areas.includes('trip'))assert.match(fit,/min\(44px,13dvh\)/);
 }
});
