(function (root) {
 'use strict';
 const margins = Object.freeze({ economy: 500, balanced: 1500, extended: 3000 });

 // Keep the entire route and its detour buffer inside one routable graph.
 // Adjacent independent graphs cannot be combined without joining their edges.
 function covers(bounds, points, profile = 'balanced') {
  if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite) ||
      bounds[0] < -180 || bounds[2] > 180 || bounds[1] < -85 || bounds[3] > 85 ||
      !Object.hasOwn(margins, profile) || !Array.isArray(points) || points.length < 2) return false;
  const latitudeMargin = margins[profile] / 110574;
  const longitudeMargin = margins[profile] / (111000 * Math.cos(Math.max(Math.abs(bounds[1]), Math.abs(bounds[3])) * Math.PI / 180));
  return points.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) &&
   point[0] >= bounds[0] + longitudeMargin && point[0] <= bounds[2] - longitudeMargin &&
   point[1] >= bounds[1] + latitudeMargin && point[1] <= bounds[3] - latitudeMargin);
 }

 function plan(points, catalog, installed, profile = 'balanced') {
  const local = [...installed.values()].find(pack => covers(pack.bounds, points, profile));
  if (local) return { state: 'installed', region: local, bytes: 0 };
  const candidates = catalog.filter(row => covers(row.bounds, points, profile));
  const next = candidates.reduce((best, row) => !best || row.bytes < best.bytes ? row : best, null);
  return next ? { state: 'available', region: next, bytes: next.bytes } : { state: 'unavailable' };
 }

 const api = { margins, covers, plan };
 root.TablohOfflineTrip = api;
 if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
