/* Read-only OBDex reference. Pure helpers are reusable in offline tests. */
(function(root){'use strict';
const SYSTEMS=Object.freeze({P:{ar:'مجموعة نقل الحركة',en:'Powertrain'},B:{ar:'الهيكل والتجهيزات',en:'Body'},C:{ar:'الشاسيه',en:'Chassis'},U:{ar:'الاتصال بين الوحدات',en:'Network communication'}});
const CODE=/^[PBCU][0-3][0-9A-F]{3}$/;
const norm=value=>String(value||'').trim().replace(/\s+/g,' ').toUpperCase();
function validate(data){
 if(!data||data.license!=='CC0-1.0'||data.verified_individually!==false||!Array.isArray(data.codes)||data.codes.length!==9533||data.count!==9533)throw Error('invalid-catalog-metadata');
 const found=new Set();
 for(const row of data.codes){if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!CODE.test(row[0])||typeof row[1]!=='string'||!row[1].trim()||row[1].length>200||found.has(row[0]))throw Error('invalid-catalog-row');found.add(row[0]);}
 return data.codes;
}
function prepare(rows){return rows.map(([code,description])=>({code,description,haystack:norm(description),system:code[0]}));}
function search(entries,query,system='all',limit=50){
 const q=norm(query),kind=['all','P','B','C','U'].includes(system)?system:'all';
 if(q.length<2)return{total:0,items:[],needsQuery:true};
 const exact=[],prefix=[],text=[];let total=0;
 for(const entry of entries){if(kind!=='all'&&entry.system!==kind)continue;const code=entry.code,codeHit=code.includes(q),descHit=entry.haystack.includes(q);if(!codeHit&&!descHit)continue;total++;
   if(code===q)exact.push(entry);else if(codeHit)prefix.push(entry);else text.push(entry);
 }
 const max=Number.isSafeInteger(limit)&&limit>=1&&limit<=100?limit:50;
 return{total,items:[...exact,...prefix,...text].slice(0,max),needsQuery:false};
}
const API=Object.freeze({SYSTEMS,CODE,norm,validate,prepare,search});root.TablohDiagnostics=API;
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof globalThis!=='undefined'?globalThis:this);