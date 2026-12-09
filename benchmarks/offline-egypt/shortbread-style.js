(function (root) {
 'use strict';
 const palettes = {
  day: { ground: '#f1eadc', water: '#a7ccdf', green: '#d9e3ca', building: '#dcd2c2',
   road: '#ded4be', main: '#cda15b', route: '#155dfa', casing: '#ffffff' },
  night: { ground: '#172736', water: '#0c3851', green: '#1b3c3b', building: '#263a49',
   road: '#455d70', main: '#a68154', route: '#67a7ff', casing: '#142745' },
  driving: { ground: '#202c37', water: '#173e53', green: '#243c3b', building: '#2d3b46',
   road: '#52626e', main: '#b18854', route: '#71a7ff', casing: '#162737' }
 };
 function shortbreadStyle(tileUrl, mode, route) {
  const colors = palettes[mode] || palettes.day;
  const source = 'egypt';
  const major = ['in', ['get', 'kind'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]];
  const wide = ['interpolate', ['linear'], ['zoom'], 6, 0.6, 11, 1.8, 15, 5];
  const narrow = ['interpolate', ['linear'], ['zoom'], 9, 0.25, 13, 1.2, 17, 3];
  const fill = (id, layer, color) => ({
   id, type: 'fill', source, 'source-layer': layer, paint: { 'fill-color': color }
  });
  const line = (id, layer, color, width, filter) => ({
   id, type: 'line', source, 'source-layer': layer,
   layout: { 'line-cap': 'round', 'line-join': 'round' },
   paint: { 'line-color': color, 'line-width': width },
   ...(filter ? { filter } : {})
  });
  const layers = [
   { id: 'background', type: 'background', paint: { 'background-color': colors.ground } },
   fill('land', 'land', colors.green),
   fill('sea', 'ocean', colors.water),
   fill('water', 'water_polygons', colors.water),
   line('river', 'water_lines', colors.water, narrow),
   ...(mode === 'driving' ? [] : [fill('buildings', 'buildings', colors.building)]),
   line('other-roads', 'streets', colors.road, narrow, ['!', major]),
   line('main-roads', 'streets', colors.main, wide, major)
  ];
  const sources = { egypt: { type: 'vector', url: tileUrl,
   attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' } };
  if (route) {
   sources.route = { type: 'geojson', data: route };
   for (const [id, width, color] of [['route-outline', 10, colors.casing], ['route', 6, colors.route]]) {
    layers.push({ id, type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
     paint: { 'line-color': color, 'line-width': width }
    });
   }
  }
  return { version: 8, sources, layers };
 }
 root.TablohShortbreadStyle = shortbreadStyle;
 if (typeof module === 'object' && module.exports) module.exports = shortbreadStyle;
})(typeof globalThis !== 'undefined' ? globalThis : this);
