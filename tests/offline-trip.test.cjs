'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { covers, plan } = require('../cockpit/offline-trip.js');
const { regions: publishedLegacy } = require('../assets/offline-regions.json');
const cairo = { id: 'test-road-grid', bounds: [31.22, 30.025, 31.26, 30.065], bytes: 1200 };
const regions = [cairo];
const centralTrip = [[31.238, 30.041], [31.239, 30.044]];
const nearEdge = [[31.222, 30.041], ...centralTrip];
const egyptTrip = [...centralTrip, [32.5498, 29.9668]];

test('shows actual catalog bytes and skips a package that is already on device', () => {
 assert.deepEqual(plan(centralTrip, regions, new Map()), { state: 'available', region: cairo, bytes: 1200 });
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

test('legacy QA download is not published or offered without a user-installed pack', () => {
 assert.equal(publishedLegacy.some(region => region.id === 'cairo-centre-qa'), false);
 assert.deepEqual(plan(centralTrip, publishedLegacy, new Map()), { state: 'unavailable' });
});
