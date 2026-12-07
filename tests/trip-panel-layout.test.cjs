'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('the trip panel exists before the shared cockpit menu manager initializes',()=>{
 const html=fs.readFileSync('cockpit/index.html','utf8');
 assert.equal([...html.matchAll(/id="tripTrackingPanel"/g)].length,1);
 assert.match(html,/id="tripTrackingPanel"><summary>/);
 assert.match(html,/trip-panel\.css\?v=1/);
});
test('trip layout preserves start, pause, resume, finish and recorded route access',()=>{
 const code=fs.readFileSync('assets/trip-session.js','utf8');
 assert.match(code,/buttons.start.hidden=active;buttons.pause.hidden=s.phase!=='running';buttons.resume.hidden=s.phase!=='paused';buttons.finish.hidden=!active/);
 assert.match(code,/const options=cockpit\?doc.createElement\('details'\):section/);
 assert.match(code,/if\(row.recordRoute\|\|row.pointCount>=2\)[\s\S]*?viewRoute\(row.id\)/);
 assert.match(code,/if\(cockpit&&index>=3\)/);
});
