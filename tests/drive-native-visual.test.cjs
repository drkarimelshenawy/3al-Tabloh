'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=name=>fs.readFileSync('src/native/android/'+name+'.java','utf8');
test('gallery uses full saved orientation boards and matching instrument art, not just an icon',()=>{
 const dash=source('DriveNativeDashboard'),art=source('DriveNativeArt');
 assert.match(dash,/DriveNativeDesign\.layoutKey\(entry\.id,wide\)/);
 assert.match(dash,/new DriveNativeArt\.BoardPreview\(activity,art,entry,c,board,wide,ar\)/);
 assert.match(art,/art\.sample\(card\.kind,style,ar\)/);
 assert.match(art,/getChildAt\(i\)\.measure\(/);
});
test('visual samples remain explicitly offline in the QA editor; real driving preserves the original owner and fresh data guards',()=>{
 const dash=source('DriveNativeDashboard');
 const refresh=dash.slice(dash.indexOf('    private void refresh(){'),dash.indexOf('    private double metric('));
 const parked=refresh.slice(refresh.indexOf('if(layoutOnly){'),refresh.indexOf('boolean speedFresh'));
 assert.match(parked,/sample values, not live/);
 assert.match(parked,/speedGauge\.data\(82,2400/);
 assert.match(parked,/return;/);
 assert.match(refresh,/speedFresh\?speed:Double\.NaN/);
 assert.match(dash,/c\.kind==DriveNativeLayout\.Kind\.MAP&&layoutOnly/);
 assert.match(dash,/c\.kind==DriveNativeLayout\.Kind\.MAP&&!editing&&!layoutOnly/);
});
test('studio live controls use explicit styled dialogs and every widget has artwork preview',()=>{
 const dash=source('DriveNativeDashboard'),art=source('DriveNativeArt');
 assert.match(dash,/Runnable updateSamples=/);
 assert.match(dash,/control\.setOnItemSelectedListener\(listener\)/);
 assert.match(dash,/setCustomTitle\(dialogTitle\(/);
 assert.match(dash,/art\.sample\(kind,colors,ar\)/);
 for(const file of ['gauge-frames/signature-arc.webp','clock-faces/luxury.webp','materials/brushed-metal.webp','materials/matte-graphite.webp']){
  assert.ok(fs.existsSync('design-studio/production-assets/'+file),file);
 }
 assert.match(art,/frameDraw/);
});
