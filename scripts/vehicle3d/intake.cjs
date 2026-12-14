// node scripts/vehicle3d/intake.cjs <unpacked owner-supplied intake v1>
const fs=require('node:fs'),crypto=require('node:crypto'),dir=process.argv[2];
const json=p=>JSON.parse(fs.readFileSync(dir+'/'+p));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const raw=new Map();
for(const a of json('inventory.json').assets){
 const b=fs.readFileSync(dir+'/'+a.path);
 if(b.length!==a.bytes||sha(b)!==a.sha256)throw Error(a.path);
 raw.set(a.path.split('/').pop(),b)
}
const packs=[],art=[],shapes=[];
let data=[],length=0;
function flush(){
 if(!length)return;
 const b=Buffer.concat(data),digest=sha(b),file='fleet/'+digest.slice(0,16)+'.bin';
 fs.mkdirSync('cockpit/fleet',{recursive:true});fs.writeFileSync('cockpit/'+file,b);
 packs.push({file,sha256:digest,bytes:length});data=[];length=0
}
function add(list,metadata,files){
 const chunks=files.map(n=>raw.get(n));
 if(chunks.some(b=>!b))throw Error(files.join());
 if(length+chunks.reduce((n,b)=>n+b.length,0)>850000)flush();
 const offset=length;
 for(const b of chunks){data.push(b);length+=b.length}
 list.push({...metadata,pack:packs.length,offset,sizes:chunks.map(b=>b.length)})
}
for(const shape of ['sedan','estate','hatch','pickup','sports','suv','van']){
 const suffix=shape==='sedan'?'':'_'+shape;
 add(shapes,{id:'horizon-'+shape,shape,kind:'car'},['car_body','car_parts'].map(k=>k+suffix+'.glb'))
}
flush();
for(const v of json('metadata/CarMate/catalog.json').vehicles){
 add(art,{id:v.id,makes:v.makes,names:v.models,year:v.yearFrom,shape:v.body},[v.base+'.webp',v.mask+'.webp'])
}
for(const k of [...raw.keys()].filter(n=>/^(body-|geely-)/.test(n)&&!n.includes('-paint'))){
 const id=k.slice(0,-5);
 add(art,id.startsWith('body')?{id,shape:id.slice(5)}:{id,makes:['Geely','جيلي'],names:id.includes('2017')?['Emgrand 7','امجراند 7']:['Imperial','امبريال'],year:id.includes('2017')?2017:null},[k,id+'-paint.webp'])
}
flush();
const db=new Map(),makes=new Map();
for(const i of [1,2])for(const b of json('metadata/MyCar/vehicle_catalogue_v'+i+'.json').brands){
 for(const m of b.models){
  db.set(m.asset,m);makes.set(m.asset.split('_')[1],[b.name_en,b.name_ar].filter(Boolean))
 }
}
const aliases=json('metadata/CarMate/launcher-body-catalog.json').makeAliases;
const seen=new Set();
for(const k of [...raw.keys()].sort()){
 if(!/^(thumb_)?car_.*\.webp$/.test(k)||/_(paint|black)\.webp$/.test(k))continue;
 const name=k.replace(/^thumb_/,''),id=name.slice(0,-5);
 if(seen.has(id))continue;
 seen.add(id);
 const [_,brand,...parts]=id.split('_'),m=db.get(name),year=Number(id.match(/_(19\d\d|20\d\d)$/)?.[1])||null;
 const names=[m?.name,m?.name_ar,parts.join(' ')].filter(Boolean).map(s=>s.replace(/\s+(19|20)\d\d$/,'').trim());
 const brands=makes.get(brand)||[brand];
 const alt=Object.entries(aliases).find(([n])=>n.toLowerCase().replace(/[^a-z]/g,'')===brand)?.[1]||[];
 const mask=id+'_paint.webp',black=k.slice(0,-5)+'_black.webp';
 add(art,{id,my:true,makes:[...new Set([brand,...brands,...alt])],names:[...new Set(names)],year,mask:raw.has(mask)},[k,...[mask,black].filter(n=>raw.has(n))])
}
flush();
fs.writeFileSync('assets/vehicle-intake.js','window.TablohIntake='+JSON.stringify({packs,shapes,art})+';\n');
console.log(shapes.length,art.length,packs.length,art.filter(a=>a.mask||!a.my).length)
