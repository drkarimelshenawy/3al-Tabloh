'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const scripts = {
  '/leaflet.css': path.join(root, 'assets/vendor/leaflet/leaflet.css'),
  '/maplibre.css': path.join(path.dirname(require.resolve('maplibre-gl/package.json')), 'dist/maplibre-gl.css'),
  '/leaflet.js': path.join(root, 'assets/vendor/leaflet/leaflet.js'),
  '/maplibre.js': path.join(path.dirname(require.resolve('maplibre-gl/package.json')), 'dist/maplibre-gl.js')
};
const server = http.createServer((req, res) => {
  if (scripts[req.url]) {
    return fs.createReadStream(scripts[req.url]).pipe(res.writeHead(200, {'Content-Type': req.url.endsWith('.css') ? 'text/css' : 'text/javascript'}));
  }
  res.writeHead(200, {'Content-Type': 'text/html'}).end('<!doctype html><meta name="viewport" content="width=device-width"><div id="map" style="width:800px;height:480px;background:#081723"></div>');
});

async function compare(browser, engine) {
  const page = await browser.newPage({viewport: {width: 800, height: 480}});
  try {
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.addStyleTag({url: '/' + engine + '.css'});
    await page.addScriptTag({url: '/' + engine + '.js'});
    return await page.evaluate(async engine => {
      // The same local geometry and camera sequence are fed to one renderer per page.
      const center = [31.2357, 30.0444];
      const features = [];
      for (let i = -20; i <= 20; i++) {
        for (const horizontal of [false, true]) {
          const offset = i * .0005;
          const [lon, lat] = center;
          const coordinates = horizontal
            ? [[lon - .01, lat + offset], [lon + .01, lat + offset]]
            : [[lon + offset, lat - .01], [lon + offset, lat + .01]];
          features.push({type: 'Feature', properties: {route: false}, geometry: {type: 'LineString', coordinates}});
        }
      }
      const replay = Array.from({length: 60}, (_, i) => [center[0] - .004 + i * .00012, center[1] + Math.sin(i / 14) * .002]);
      features.push({type: 'Feature', properties: {route: true}, geometry: {type: 'LineString', coordinates: replay}});
      const data = {type: 'FeatureCollection', features};
      const color = route => route ? '#45dff6' : '#426276';
      const begin = performance.now();
      let render, dispose;
      if (engine === 'leaflet') {
        const map = L.map('map', {preferCanvas: true, zoomControl: false, attributionControl: false}).setView([center[1], center[0]], 16);
        L.geoJSON(data, {style: feature => ({color: color(feature.properties.route), weight: feature.properties.route ? 5 : 1})}).addTo(map);
        const dot = L.circleMarker([center[1], center[0]], {radius: 5, color: '#fff'}).addTo(map);
        render = ([lon, lat]) => {map.panTo([lat, lon], {animate: false});dot.setLatLng([lat, lon]);};
        dispose = () => map.remove();
        await new Promise(requestAnimationFrame);
      } else {
        const map = new maplibregl.Map({container: 'map', center, zoom: 15, attributionControl: false, style: {
          version: 8, sources: {roads: {type: 'geojson', data}}, layers: [
            {id: 'background', type: 'background', paint: {'background-color': '#081723'}},
            {id: 'roads', type: 'line', source: 'roads', paint: {
              'line-color': ['case', ['get', 'route'], color(true), color(false)],
              'line-width': ['case', ['get', 'route'], 5, 1]
            }}
          ]
        }});
        await new Promise((resolve, reject) => {map.once('load', resolve);map.once('error', event => reject(event.error));});
        const dot = document.createElement('span');
        dot.style.cssText = 'width:10px;height:10px;border-radius:50%;background:white';
        const marker = new maplibregl.Marker({element: dot}).setLngLat(center).addTo(map);
        render = point => {map.jumpTo({center: point});marker.setLngLat(point);};
        dispose = () => map.remove();
      }
      const readyMs = performance.now() - begin;
      try {
        const intervals = [], work = [];
        let previous;
        for (const point of replay) {
          const time = await new Promise(requestAnimationFrame);
          if (previous !== undefined) intervals.push(time - previous);
          previous = time;
          const start = performance.now();render(point);work.push(performance.now() - start);
        }
        const percentile = (values, rate) => values.sort((a, b) => a - b)[Math.ceil(values.length * rate) - 1];
        return {engine, readyMs, samples: intervals.length, frameMedianMs: percentile(intervals, .5), frameP95Ms: percentile(intervals, .95), updateP95Ms: percentile(work, .95)};
      } finally {
        dispose();
      }
    }, engine);
  } finally {
    await page.close();
  }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.TABLOH_CHROMIUM_EXECUTABLE,
      args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    });
    const results = [];
    for (let i = 0; i < 3; i++) {
      for (const engine of ['leaflet', 'maplibre']) results.push(await compare(browser, engine));
    }
    assert.ok(results.every(result => result.samples === 59));
    console.log(JSON.stringify({browser: browser.version(), results}, null, 2));
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {console.error(error);process.exitCode = 1;});
