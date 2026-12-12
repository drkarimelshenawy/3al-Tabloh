'use strict';
const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
test('Tabloh Radio can use HTTPS audio without relaxing the cockpit script or connection policy',()=>{
 const html=readFileSync(path.join(__dirname,'../cockpit/index.html'),'utf8');
 const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)?.[1];
 assert.ok(policy,'missing firmware/website page policy');
 const directives=Object.fromEntries(policy.split(';').map(x=>x.trim().split(/\s+/)).map(([key,...value])=>[key,value]));
 assert.deepEqual(directives['media-src'],["'self'",'blob:','https:']);
 assert.deepEqual(directives['script-src'],["'self'"]);
 assert.deepEqual(directives['object-src'],["'none'"]);
 assert.ok(directives['connect-src'].every(s=>s!=='https:'&&s!=='*'));
});
