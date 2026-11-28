'use strict';
// Exact runtime merge; no remote queries or made-up model-year photos.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),root=path.resolve(__dirname,'..');
require('../assets/garaj/data.js');require('../assets/brand-logos.js');
const core=require('../assets/garaj-core.js'),moto=require('../assets/motorcycle-catalog.js'),car=require('../assets/car-catalog.json'),eg=require('../assets/egypt-market-research-v1.json');
const merged=core.merge(globalThis.TablohGarajData,car,moto,eg.models),out=process.argv[2]||path.join(root,'catalog-qa');
const isFile=p=>typeof p==='string'&&p.startsWith('assets/')&&fs.existsSync(path.join(root,p))&&fs.statSync(path.join(root,p)).isFile();
const all=merged.rows.filter(b=>b.kind!=='truck'),rows=[],brands=[];
for(const b of all){
 const logo=b.logo&&isFile('assets/garaj/'+b.logo)?'GARAJ-local-unreviewed-rights':[b.english,...b.aliases,b.name].some(x=>globalThis.TablohBrand.hasLogo(x))?'existing-local-mark':'missing';
 brands.push({kind:b.kind,brandId:b.id,brand:b.english,arabic:b.name,logo,models:b.models.length});
 for(const m of b.models){
  const approved=m.refs.filter(x=>x.source==='existing-moto'&&moto.photoFor(x.id)?.local).map(x=>moto.photoFor(x.id)).filter(p=>isFile(p.local_asset)&&p.license&&p.photo_year);
  rows.push({kind:b.kind,brand:b.english,model:m.name,logo,photo:approved.length?'year-specific-local-candidate':'missing-verified-model-photo',years:approved.map(x=>x.photo_year).join('|'),sources:[...new Set(m.refs.map(x=>x.source))].join('|')});
 }
}
const csv=(rows,headers)=>headers.join(',')+'\n'+rows.map(row=>headers.map(h=>'"'+String(row[h]??'').replaceAll('"','""')+'"').join(',')).join('\n')+'\n';
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'brands.csv'),csv(brands,['kind','brandId','brand','arabic','logo','models']));fs.writeFileSync(path.join(out,'models.csv'),csv(rows,['kind','brand','model','logo','photo','years','sources']));
const summary={brands:brands.length,missingLogo:brands.filter(x=>x.logo==='missing').length,emptyModelLists:brands.filter(x=>!x.models).length,models:rows.length,modelPhotoCandidates:rows.filter(x=>x.photo!=='missing-verified-model-photo').length,conflicts:merged.conflicts,notice:'Names are merged, not guaranteed Egyptian fitment; asset rights are not certified. Generic previews are not model photos.'};
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary,null,2));
