'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=x=>fs.readFileSync(x,'utf8');

for(const [dir,css,back,language] of [
 ['roadside','roadside.css','maintenance','language'],
 ['trips','trips.css','maintenance','language'],
 ['transfer','transfer.css','settings/backup','lang']
]){
 test(dir+' standalone module keeps brand, Android-safe routing and language control',()=>{
  const page=read(dir+'/index.html'),styles=read(dir+'/'+css);
  assert.match(page,/class="subpage-nav-links"/);
  assert.match(page,/class="subpage-brand" href="\.\.\/index\.html#\/home"/);
  assert.match(page,/src="\.\.\/assets\/logo-horizontal\.png"/);
  assert.ok(page.includes('class="subpage-back" href="../index.html#/'+back+'"'));
  assert.ok(page.includes('id="'+language+'"'));
  assert.match(styles,/\.subpage-nav-links\{/);
  assert.match(styles,/\.subpage-brand img\{/);
  assert.match(styles,/env\(safe-area-inset-top\)/);
  assert.match(styles,/@media\(max-width:390px\)/);
  assert.doesNotMatch(page,/href="\.\.\/#\//);
 });
}
test('unified standalone headers do not obscure safety, privacy or transfer requirements',()=>{
 assert.match(read('roadside/index.html'),/في خطر مباشر؟/);
 assert.match(read('trips/index.html'),/Manual entries do not require location/);
 assert.match(read('trips/index.html'),/Optional tracking uses location permission and a visible notification/);
 assert.match(read('transfer/index.html'),/at least 12 characters/);
});
test('PWA offline styles match page assets, and nine app source fragments remain unchanged',()=>{
 const sw=read('sw.js');
 for(const file of [
  "'./roadside/roadside.css?v=2'",
  "'./trips/trips.css?v=0.9.10.1'",
  "'./transfer/transfer.css?v=2'"
 ])assert.ok(sw.includes(file),'offline cache missing '+file);
 assert.match(read('roadside/index.html'),/href="roadside\.css\?v=2"/);
 assert.match(read('trips/index.html'),/href="trips\.css\?v=0\.9\.10\.1"/);
 assert.match(read('transfer/index.html'),/href="transfer\.css\?v=2"/);
 const source=['01-foundation-routing','02-alerts-and-drawer','03-access-and-vehicles',
  '04-maintenance-ui','05-vehicle-profile','06-install-and-settings',
  '07-backup-and-drive','08-service-workflows','09-reports-and-boot']
  .map(x=>read('src/app/'+x+'.part')).join('');
 assert.equal(read('assets/app.js'),source);
});
