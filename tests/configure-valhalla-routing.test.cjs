'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {configure}=require('../scripts/configure-valhalla-routing.cjs');
const config=JSON.stringify({appId:'com.altabloh.app',plugins:{SystemBars:{insetsHandling:'css'}}});
const html='<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; connect-src \'self\' https://router.project-osrm.org; object-src \'none\'">';
test('authorized endpoint reaches Capacitor and precisely scopes compiled WebView CORS allowlist',()=>{
 const endpoint='https://routing.example.test:8443/v1/route';
 const result=configure(config,html,endpoint);
 assert.equal(JSON.parse(result.configText).plugins.TablohNavigation.valhallaEndpoint,endpoint);
 assert.equal(JSON.parse(result.configText).plugins.SystemBars.insetsHandling,'css');
 assert.match(result.html,/connect-src 'self' https:\/\/router\.project-osrm\.org https:\/\/routing\.example\.test:8443;/);
 assert.deepEqual(configure(result.configText,result.html,endpoint),result);
});
test('configuration rejects unauthorized endpoint shapes and conflicting owner demo flag',()=>{
 for(const url of ['http://routing.example.test/route','https://u:p@routing.example.test/route',
 'https://routing.example.test/route?key=x','https://routing.example.test/route#id','https://routing.example.test'])
  assert.throws(()=>configure(config,html,url),/Invalid authorized Valhalla/);
 const demoConfig=JSON.stringify({appId:'com.altabloh.app',plugins:{TablohNavigation:{osrmBase:'https://router.project-osrm.org'}}});
 assert.throws(()=>configure(demoConfig,html,'https://routing.example.test/route'),/Do not combine/);
});

test('fails closed if a previously generated build is rerun without its endpoint or with another origin',()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
 const {configureAndroidRouting}=require('../scripts/configure-valhalla-routing.cjs');
 const assets=fs.mkdtempSync(path.join(os.tmpdir(),'tabloh-route-config-'));
 try {
  fs.writeFileSync(path.join(assets,'capacitor.config.json'),configure(config,html,'https://routing.example.test/route').configText);
  assert.throws(()=>configureAndroidRouting(assets,undefined),/Resync Android/);
  assert.throws(()=>configure(configure(config,html,'https://routing.example.test/route').configText,html,
   'https://other.example.test/route'),/Resync Android/);
 } finally {fs.rmSync(assets,{recursive:true,force:true})}
});
