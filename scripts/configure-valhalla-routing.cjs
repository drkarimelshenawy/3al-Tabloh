'use strict';

const fs = require('node:fs');
const path = require('node:path');

function configure(configText, html, endpoint) {
 const url = new URL(endpoint);
 if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
     url.pathname === '/' || /[\s"'<>]/.test(url.origin)) {
  throw Error('Invalid authorized Valhalla HTTPS route endpoint');
 }
 const config = JSON.parse(configText);
 if (config.appId !== 'com.altabloh.app') throw Error('Routing configuration app ID mismatch');
 config.plugins ??= {};
 const routing = config.plugins.TablohNavigation ?? {};
 if (routing.valhallaEndpoint && routing.valhallaEndpoint !== url.href) {
  throw Error('Resync Android before changing the authorized routing endpoint');
 }
 if (routing.osrmBase === 'https://router.project-osrm.org') {
  throw Error('Do not combine an authorized Valhalla endpoint with the owner demo routing configuration');
 }
 config.plugins.TablohNavigation = { ...routing, valhallaEndpoint: url.href };
 const matches = [...html.matchAll(/\bconnect-src\s+([^;"]+)(?=;)/g)];
 if (matches.length !== 1) throw Error('Expected one cockpit CSP connect-src policy');
 const allowed = matches[0][1].trim().split(/\s+/);
 const policy = allowed.includes(url.origin) ? html : html.replace(matches[0][0], 'connect-src ' + [...allowed, url.origin].join(' '));
 return { configText: JSON.stringify(config, null, 2) + '\n', html: policy };
}

function configureAndroidRouting(assetDir, endpoint, { check = false } = {}) {
 const configPath = path.join(assetDir, 'capacitor.config.json');
 if (!endpoint) {
  if (fs.existsSync(configPath) && JSON.parse(fs.readFileSync(configPath, 'utf8')).plugins?.TablohNavigation?.valhallaEndpoint) {
   throw Error('Resync Android or provide TABLOH_VALHALLA_ENDPOINT for the embedded routing service');
  }
  return;
 }
 const htmlPath = path.join(assetDir, 'public', 'cockpit', 'index.html');
 const configText = fs.readFileSync(configPath, 'utf8');
 const html = fs.readFileSync(htmlPath, 'utf8');
 const next = configure(configText, html, endpoint);
 for (const [filename, before, after] of [[configPath, configText, next.configText], [htmlPath, html, next.html]]) {
  if (before === after) continue;
  if (check) throw Error('Android routing configuration is not up to date: ' + filename);
  fs.writeFileSync(filename, after);
 }
}

module.exports = { configure, configureAndroidRouting };
