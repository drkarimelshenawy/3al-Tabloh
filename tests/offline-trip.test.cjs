'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { covers, plan } = require('../cockpit/offline-trip.js');
const { regions } = require('../assets/offline-regions.json');
const cairo = regions[0];
const centralTrip = [[31.238, 30.041], [31.239, 30.044]];
const nearEdge = [[31.222, 30.041], ...centralTrip];
const egyptTrip = [...centralTrip, [32.5498, 29.9668]];

test('shows actual catalog bytes and skips a package that is already on device', () => {
 assert.deepEqual(plan(centralTrip, regions, new Map()), { state: 'available', region: cairo, bytes: 1147586 });
 assert.deepEqual(plan(centralTrip, regions, new Map([[cairo.id, cairo]])), { state: 'installed', region: cairo, bytes: 0 });
});

test('detour buffer and all route vertices must fit a single downloaded graph', () => {
 assert.equal(covers(cairo.bounds, centralTrip, 'balanced'), true);
 assert.equal(covers(cairo.bounds, centralTrip, 'extended'), false);
 assert.equal(covers(cairo.bounds, nearEdge, 'economy'), false);
 assert.equal(plan(egyptTrip, regions, new Map()).state, 'unavailable');
 assert.equal(plan([...centralTrip, [31.24, 30.08], centralTrip[0]], regions, new Map()).state, 'unavailable');
 assert.equal(covers(cairo.bounds, [['31.238', 30.04], centralTrip[1]]), false);
});
