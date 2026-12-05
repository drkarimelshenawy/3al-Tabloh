'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');

const logos=[
  {name:'logo-horizontal.png',width:1536,height:654},
  {name:'logo-round.png',width:512,height:512},
  {name:'logo-dark.png',width:1983,height:793},
];
const pngSignature=Buffer.from([137,80,78,71,13,10,26,10]);
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8');
const css=fs.readFileSync(path.join(root,'assets/app.css'),'utf8');
const androidBrand=fs.readFileSync(path.join(root,'scripts/brand-android.py'),'utf8');

for(const logo of logos){
  test('optimized logo keeps PNG format, exact dimensions, and cache reference: '+logo.name,()=>{
    const b=fs.readFileSync(path.join(root,'assets',logo.name));
    assert.ok(b.subarray(0,8).equals(pngSignature),'not a valid PNG signature');
    assert.equal(b.toString('ascii',12,16),'IHDR','IHDR chunk missing');
    assert.equal(b.readUInt32BE(16),logo.width,'width changed');
    assert.equal(b.readUInt32BE(20),logo.height,'height changed');
    assert.ok(b.length<210000,'logo exceeds agreed size budget');
    assert.ok(sw.includes('assets/'+logo.name),'logo missing from service worker precache');
    // Android uses the round asset for native launcher art, not the web splash.
    if(logo.name==='logo-round.png'){
      assert.match(androidBrand,/LOGO = ROOT \/ "assets" \/ "logo-round\.png"/);
      assert.match(androidBrand,/Image\.open\(LOGO\)/);
    }else assert.ok(app.includes(logo.name)||css.includes(logo.name),'logo reference missing');
  });
}

test('total image budget is below 500KB',()=>{
 const sum=logos.reduce((bytes,l)=>bytes+fs.statSync(path.join(root,'assets',l.name)).size,0);
 assert.ok(sum<500000,'PNG total grew past budget: '+sum);
});

test('nine source fragments rebuild the existing production JavaScript byte-for-byte',()=>{
 const names=fs.readdirSync(path.join(root,'src/app')).filter(x=>x.endsWith('.part')).sort();
 assert.equal(names.length,9);
 const rebuilt=Buffer.concat(names.map(x=>fs.readFileSync(path.join(root,'src/app',x))));
 const runtime=fs.readFileSync(path.join(root,'assets/app.js'));
 assert.ok(runtime.equals(rebuilt),'runtime JS diverges from source fragments');
});
