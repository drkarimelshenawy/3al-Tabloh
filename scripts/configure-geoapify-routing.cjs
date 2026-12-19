'use strict';

const fs = require('node:fs');
const path = require('node:path');

function configure(configText, html, endpoint) {
 let url;
 try { url = new URL(endpoint); } catch {}
 if (!url || url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
     url.pathname !== '/route' || !/^https:\/\/[A-Za-z0-9.-]+(?::\d+)?$/.test(url.origin) ||
     url.hostname === 'api.geoapify.com' || url.hostname === 'localhost') {
  throw Error('Expected an authorized Geoapify gateway HTTPS /route endpoint without credentials');
 }
 const config=JSON.parse(configText);
 if (config.appId !== 'com.altabloh.app') throw Error('Routing configuration app ID mismatch');
 config.plugins ??= {};
 const routing=config.plugins.TablohNavigation ?? {};
 if (routing.geoapifyEndpoint && routing.geoapifyEndpoint !== url.href) {
  throw Error('Resync Android before changing the authorized Geoapify routing endpoint');
 }
 if ([routing.valhallaEndpoint,routing.orsEndpoint].includes(url.href)) {
  throw Error('Geoapify gateway endpoint must be separate from the configured routing providers');
 }
 const matches=[...html.matchAll(/\bconnect-src\s+([^;"]+)(?=;)/g)];
 if (matches.length !== 1) throw Error('Expected one cockpit CSP connect-src policy');
 const sources=matches[0][1].trim().split(/\s+/);
 const policy=sources.includes(url.origin) ? html : html.replace(matches[0][0], 'connect-src '+[...sources,url.origin].join(' '));
 config.plugins.TablohNavigation={...routing,geoapifyEndpoint:url.href};
 return {configText:JSON.stringify(config,null,2)+'\n',html:policy};
}

function configureAndroidGeoapify(assetDir, endpoint, {check=false}={}) {
 const configPath=path.join(assetDir,'capacitor.config.json');
 if (!endpoint) {
  if (fs.existsSync(configPath) && JSON.parse(fs.readFileSync(configPath,'utf8')).plugins?.TablohNavigation?.geoapifyEndpoint)
   throw Error('Resync Android or provide TABLOH_GEOAPIFY_ENDPOINT for the embedded routing service');
  return;
 }
 const htmlPath=path.join(assetDir,'public','cockpit','index.html');
 const configText=fs.readFileSync(configPath,'utf8'),html=fs.readFileSync(htmlPath,'utf8');
 const next=configure(configText,html,endpoint);
 for (const [file,before,after] of [[configPath,configText,next.configText],[htmlPath,html,next.html]]) {
  if (before===after) continue;
  if (check) throw Error('Android Geoapify routing configuration is not up to date: '+file);
  fs.writeFileSync(file,after);
 }
}
module.exports={configure,configureAndroidGeoapify};
