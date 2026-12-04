const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const trips = require('../trips/trip-core.js');

test('manual distance precision never creates an invalid journal on reload', () => {
  const vehicleId = 'vehicle-a';
  const row = {id:'trip-a',vehicleId,date:'2026-10-06',purpose:'personal',from:'Home',to:'Work'};
  assert.throws(() => trips.nextJournal(null, {type:'upsert',row:{...row,manualDistanceKm:'0.004'}}, vehicleId), /invalid-distance/);
  const journal = trips.nextJournal(null, {type:'upsert',row:{...row,manualDistanceKm:'0.006'}}, vehicleId);
  const reloaded = trips.validateJournal(JSON.parse(JSON.stringify(journal)), vehicleId);
  assert.equal(reloaded.invalidCount,0);
  assert.deepEqual(trips.distance(reloaded.entries[0]),{km:0.01,quality:'estimated'});
});

test('actual native trip timing gate distinguishes regular fixes, GPS gaps, and pause replays', t => {
  const executable = process.platform==='win32'?'.exe':'';
  const tool = name => process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME,'bin',name+executable) : name+executable;
  if (spawnSync(tool('javac'), ['-version']).error?.code === 'ENOENT') {
    return t.skip('Install a JDK or set JAVA_HOME to verify the native gate');
  }
  const native = fs.readFileSync(path.join(__dirname,'../src/native/android/TablohTripService.java'),'utf8');
  const gate = native.match(/    static final class TripFixWindow \{[\s\S]*?\n    \}/)?.[0];
  assert.ok(gate,'Test must compile the production window, not a reimplementation');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'tabloh-trip-window-'));
  try {
    fs.writeFileSync(path.join(dir,'TripFixFixture.java'),`public class TripFixFixture {
${gate}
    static final long SECOND=1_000_000_000L;
    static void check(boolean expected,String why){if(!expected)throw new AssertionError(why);}
    public static void main(String[] args){
        TripFixWindow window=new TripFixWindow();
        window.reset(SECOND);
        long anchor=SECOND;
        for(int t=1;t<=91;t+=3){
            long fix=t*SECOND;
            check(window.accepts(fix,fix+1000),"fresh fix "+t);
            check(window.reseed(fix)==(t==1),"regular sampling must not reseed the movement anchor "+t);
            window.observed(fix);
        }
        check(91*SECOND-anchor>60*SECOND,"fixture must cross the old anchor timeout");
        check(!window.reseed(151*SECOND),"exactly 60 seconds is continuous");
        check(window.reseed(152*SECOND),"GPS gap must reseed");
        check(!window.accepts(88*SECOND,92*SECOND),"out-of-order replay");
        check(!window.accepts(92*SECOND,108*SECOND),"stale fix");
        check(!window.accepts(92*SECOND+1,92*SECOND),"future nanosecond");
        window.reset(200*SECOND);
        check(!window.accepts(199*SECOND,201*SECOND),"pre-resume sample");
        check(window.accepts(201*SECOND,201*SECOND),"resumed measurement");
        check(window.reseed(201*SECOND),"resume starts a new displacement anchor");
    }
}`);
    const compiled=spawnSync(tool('javac'),['TripFixFixture.java'],{cwd:dir,encoding:'utf8'});
    assert.equal(compiled.status,0,compiled.stderr||String(compiled.error||'compile failed'));
    const executed=spawnSync(tool('java'),['-cp',dir,'TripFixFixture'],{cwd:dir,encoding:'utf8'});
    assert.equal(executed.status,0,executed.stderr||String(executed.error||'fixture failed'));
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
