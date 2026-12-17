const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('settings search handles Arabic, English, punctuation and multiword queries',()=>{
 const source=read('assets/app.js');
 const start=source.indexOf('function settingsQueryMatches(value,query){');
 assert.notEqual(start,-1,'settings search matcher must exist');
 const end=source.indexOf('\nasync function showMore()',start);
 assert.ok(end>start,'settings search matcher boundary must exist');
 const fn=source.slice(start,end);
 const matches=vm.runInNewContext(fn+';settingsQueryMatches');
 assert.equal(matches('إعدادات المظهر والثِّيم','اعدادات ثيم'),true);
 assert.equal(matches('الخصوصية والبيانات','خصوصيه بيانات'),true);
 assert.equal(matches('Google Drive — Account','drive account'),true);
 assert.equal(matches('Google Drive — Account','fuel'),false);
 assert.equal(matches('الإشعارات',''),true);
 assert.equal(matches('نسخة احتياطية','نسخه احتياطيه'),true);
 assert.equal(matches('Settings','settings fuel'),false);
 assert.match(source,/search\.addEventListener\('input',filterSettings\)/);
 assert.match(source,/section\.hidden=!visible/);
});
function fakeDocument(){
 class Node{
  constructor(type){this.type=type;this.children=[];this.dataset={};this.attrs={};this.style={setProperty(){}};this.textContent=''}
  append(n){n.parent=this;this.children.push(n)}
  setAttribute(k,v){this.attrs[k]=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(v)}
  querySelectorAll(q){const result=[];for(const child of this.children){if(child.attrs.class?.split(' ').includes(q.slice(1)))result.push(child);result.push(...child.querySelectorAll(q))}return result}
  querySelector(q){return this.querySelectorAll(q)[0]||null}
  replaceChildren(){this.children=[]}
  remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}
 }
 return {documentElement:{lang:'en'},createElementNS:(_,t)=>new Node(t),Node}
}
test('five signature dials use valid real readings and clear unavailable ones',()=>{
 const document=fakeDocument(),world={document};vm.runInNewContext(read('assets/signature-dials.js'),world);
 const api=world.TablohSignatureDials,C=require('../design-studio/core.js');
 assert.deepEqual(Array.from(api.designs),["titanium","neon-pulse","crystal","egyptian-gt","horizon-touring"].filter(id=>Object.hasOwn(C.themes,id)));
 for(const id of api.designs){
  const dial=api.face(new document.Node('div'),id);
  api.update(dial,{kmh:82,source:'gps'});
  assert.equal(dial.querySelector('.deck-digits').textContent,'82',id);
  api.update(dial,{kmh:82,source:'fake'});assert.equal(dial.querySelector('.deck-digits').textContent,'—',id);
 }
 const dial=api.face(new document.Node('div'),'horizon-touring');
 api.update(dial,{kmh:85,source:'obd'});
 assert.equal(dial.querySelectorAll('.deck-tour-segment').filter(n=>n.attrs.opacity==='1').length,8);
 api.update(dial,null);assert.equal(dial.querySelectorAll('.deck-tour-segment').filter(n=>n.attrs.opacity==='1').length,0);
});
