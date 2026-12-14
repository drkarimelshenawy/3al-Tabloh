const test=require('node:test'), assert=require('node:assert/strict');
const road=require('../cockpit/on-the-road.js'), layout=require('../cockpit/pro-layout.js');
test('road panel only accepts selected GPS/OBD readings; zero is not missing',()=>{
 assert.deepEqual(road.safeSpeed({source:'gps',kmh:0}),{source:'GPS',kmh:0});
 assert.deepEqual(road.safeSpeed({source:'obd',kmh:63.6}),{source:'OBD',kmh:64});
 for(const item of [null,{}, {source:'debug',kmh:40},{source:'gps',kmh:NaN},{source:'gps',kmh:-1},{source:'obd',kmh:361}])assert.equal(road.safeSpeed(item),null);
});
test('compact read-only labels strip control characters and are bounded',()=>{
 assert.equal(road.clean('  أ\u202Eهلا\n  بك '),'أهلا بك');
 assert.equal(road.clean('a'.repeat(500)).length,112);
 assert.equal(road.clean({}), '');
});
test('one companion with six choices, critical map and speed always on the road layout',()=>{
 assert.deepEqual(road.keys,['music','radio','prayer','weather','speed','health']);
 assert.equal(layout.profiles['on-the-road'].ar,'عَ الطريق');
 assert.deepEqual(layout.visibility({layout:'on-the-road',cards:{trip:false}}),['navigation','speed','trip','guidance']);
 assert.ok(layout.plan({layout:'on-the-road'},{wide:false}).tracks.includes('70svh'));
 assert.ok(layout.plan({layout:'on-the-road'},{wide:false}).areas.startsWith('"navigation" "companion" "rail"'));
 assert.ok(layout.plan({layout:'on-the-road'},{wide:true}).areas.startsWith('"navigation companion" "rail rail"'));
 assert.ok(layout.plan({layout:'on-the-road',side:'end'},{wide:true}).areas.startsWith('"companion navigation" "rail rail"'));
});
