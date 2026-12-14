(function(root){'use strict';
const norm=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ـ/g,'').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[^\p{L}\p{N}]/gu,'');
const kinds=['car','motorcycle','scooter_petrol','scooter_electric'],group=k=>k==='car'?'car':'motorcycle';
const shapes={car:['sedan','hatchback','suv','crossover','pickup','microbus'],motorcycle:['motorcycle'],scooter_petrol:['scooter'],scooter_electric:['scooter']};
const palette=['#f2f2f0','#1b1c1f','#9aa0a6','#5b6068','#b3121a','#0f3d7a','#2b6cb0','#7a5230','#c9b38a','#2f6b3f','#e2731b','#d9c11a'];
const popular={car:'hyundai toyota kia nissan chevrolet chery mg renault peugeot opel fiat skoda seat suzuki mitsubishi byd geely jetour changan baic bmw mercedes-benz volkswagen haval jac citroen proton dfsk exeed omoda jaecoo kaiyi bestune hongqi gac forthing deepal speranza daewoo lada nasr'.split(' '),motorcycle:'sym benelli haojiang bajaj tvs dayun haojue glide hawa keeway kymco pullman halawa wuyang honda yamaha suzuki hero vespa lifan cfmoto ktm kawasaki bmw'.split(' ')};
function merge(pack,car=[],moto={brands:[],models:[]},egypt=[]){const rows=[],conflicts=[],aliases=pack.aliases||{},am=new Map(Object.entries(aliases).map(([a,b])=>[norm(a),norm(b)]));const canonical=x=>am.get(norm(x))||norm(x);const keys=b=>[b.id,b.name,b.english,...(b.aliases||[])].map(canonical).filter(Boolean);
function insert(b,source){if(!b?.id||!b.english||!b.kind)return;const k=keys(b),same=rows.filter(r=>r.kind===b.kind&&(norm(r.id)===norm(b.id)||keys(r).some(x=>k.includes(x))));let r=same.length===1?same[0]:null;if(same.length>1){conflicts.push({kind:b.kind,id:b.id,matches:same.map(x=>x.id)});r=same.find(x=>x.id===b.id)||null}if(!r){r={kind:b.kind,id:b.id,name:b.name||b.english,english:b.english,logo:null,aliases:[],models:[]};rows.push(r)}r.aliases=[...new Set([...r.aliases,b.id,b.name,b.english].filter(Boolean))];if(!r.logo&&b.logo)r.logo=b.logo;for(const m of b.models||[]){const name=typeof m==='string'?m:String(m?.n??m?.name_en??m?.model??'');if(!name.trim())continue;let old=r.models.find(x=>norm(x.name)===norm(name));if(!old){old={name,refs:[]};r.models.push(old)}const ref={source,...(typeof m==='object'?m:{n:name})};if(!old.refs.some(x=>JSON.stringify(x)===JSON.stringify(ref)))old.refs.push(ref)}}
for(const b of car)insert({kind:'car',id:b.id,name:b.ar,english:b.en,models:b.models},'existing-car');for(const b of moto.brands||[])insert({kind:'motorcycle',id:b.id,name:b.name_ar,english:b.name_en,models:(moto.models||[]).filter(m=>m.brand_id===b.id)},'existing-moto');for(const b of pack.brands||[])insert(b,'garaj');for(const entry of pack.officialModels||[]){
 const candidates=rows.filter(b=>b.kind===entry.kind&&norm(b.id)===norm(entry.brandId));
 if(candidates.length!==1||!/^https:\/\//.test(entry.source)||entry.marketVerified!==false||entry.maintenanceApproved!==false)continue;
 const b=candidates[0];insert({kind:b.kind,id:b.id,name:b.name,english:b.english,models:entry.models.map(n=>({n,referenceUrl:entry.source,marketVerified:false,maintenanceApproved:false}))},'official-model-reference');
}
for(const m of egypt){const r=rows.filter(b=>b.kind==='car'&&keys(b).includes(canonical(m.make)));if(r.length===1)insert({kind:'car',id:r[0].id,name:r[0].name,english:r[0].english,models:[{n:m.model,egyptResearchId:m.id,year:m.model_year}]},'egypt-research');else conflicts.push({kind:'car',id:m.id,reason:'Egypt make unresolved'})}for(const b of rows){const id=canonical(b.id);b.aliases=[...new Set([...b.aliases,...Object.entries(aliases).filter(([a,target])=>canonical(target)===id).map(([a])=>a)])]}
return {rows,conflicts,aliases}}
function matches(b,q,aliases={}){const s=norm(q);if(!s)return true;const a=Object.entries(aliases).filter(([k,v])=>norm(v)===norm(b.id)||b.aliases.some(x=>norm(x)===norm(v))).map(([k])=>k);return [b.id,b.name,b.english,...b.aliases,...a].some(v=>norm(v).includes(s))}
function available(rows,kind,{all=false,query='',lang='ar',aliases={}}={}){const list=rows.filter(b=>b.kind===group(kind)&&matches(b,query,aliases)),c=new Intl.Collator(lang,{numeric:true,sensitivity:'base'});list.sort((a,b)=>c.compare(lang==='ar'?a.name:a.english,lang==='ar'?b.name:b.english));if(all||norm(query))return list;const selected=popular[group(kind)].map(id=>list.find(b=>norm(b.id)===norm(id)||b.aliases.some(x=>norm(x)===norm(id)))).filter(Boolean);return selected.length?[...new Set(selected)]:list.slice(0,24)}
// Direct identity wins. A normalized alias is usable only if it identifies
// one maker within the selected vehicle kind; never guess across categories.
function brandFor(rows,vehicle,aliases={}){
 const make=norm(vehicle?.make);
 const kind=vehicle?.vehicleKind||'car';
 if(!make||!Array.isArray(rows)||(!kinds.includes(kind)&&kind!=='truck'))return null;
 const sameKind=rows.filter(row=>row.kind===(kind==='truck'?'truck':group(kind)));
 const lookup=target=>sameKind.filter(row=>[row.id,row.name,row.english,...(row.aliases||[])].some(x=>norm(x)===target));
 const direct=lookup(make);
 if(direct.length)return direct.length===1?direct[0]:null;
 const mapped=new Set(Object.entries(aliases||{}).filter(([name])=>norm(name)===make).map(([,target])=>norm(target)).filter(Boolean));
 if(mapped.size!==1)return null;
 const inferred=lookup(mapped.values().next().value);
 return inferred.length===1?inferred[0]:null;
}
function brandLogoFile(brand){
 return typeof brand?.logo==='string'&&/^Brand-Logos\/[a-z0-9_-]+\.png$/i.test(brand.logo)?'assets/garaj/'+brand.logo:null;
}
function validAppearance(kind,shape,color){return kinds.includes(kind)&&(shapes[kind]||[]).includes(shape)&&palette.includes(color)}
function imageFor(v){return validAppearance(v.vehicleKind||'car',v.garajShape,v.garajColor)?'assets/garaj/previews/'+v.garajShape+'-'+v.garajColor.slice(1)+'.webp':null}
function motorcycleRef(b,model,kind,prior){const refs=(b?.models.find(x=>norm(x.name)===norm(model))?.refs||[]).filter(x=>x.source==='existing-moto');const eligible=refs.filter(x=>kind==='scooter_electric'?x.category==='scooter_electric':kind==='scooter_petrol'?['scooter_petrol','maxi_scooter_petrol'].includes(x.category):!['scooter_petrol','maxi_scooter_petrol','scooter_electric','electric_three_wheeler','tricycle_petrol'].includes(x.category));return eligible.find(x=>x.id===prior)||(eligible.length===1?eligible[0]:null)}
const API={norm,merge,matches,available,group,kinds,shapes,palette,validAppearance,imageFor,motorcycleRef,brandFor,brandLogoFile};root.TablohGarajCore=Object.freeze(API);if(typeof module==='object'&&module.exports)module.exports=API;
})(globalThis);
