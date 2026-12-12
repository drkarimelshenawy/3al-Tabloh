/* Read-only OBDex reference. Pure helpers are reusable in offline tests. */
(function(root){'use strict';
const SYSTEMS=Object.freeze({P:{ar:'مجموعة نقل الحركة',en:'Powertrain'},B:{ar:'الهيكل والتجهيزات',en:'Body'},C:{ar:'الشاسيه',en:'Chassis'},U:{ar:'الاتصال بين الوحدات',en:'Network communication'}});
const CODE=/^[PBCU][0-3][0-9A-F]{3}$/;
// These are translated reference titles, not severity, diagnosis or part replacement advice.
const ARABIC=Object.freeze({
 P0016:'عدم تطابق موضعي عمود المرفق وعمود الكامات، صف الأسطوانات 1، الحساس A',
 P0030:'دائرة التحكم في سخان حساس الأكسجين، صف الأسطوانات 1، الحساس 1',
 P0068:'عدم تطابق قراءتي ضغط مجمع السحب أو تدفق الهواء مع موضع الخانق',
 P0070:'دائرة حساس درجة حرارة الهواء الخارجي A',
 P0087:'ضغط الوقود في مسطرة الوقود أو المنظومة أقل من المطلوب',
 P0100:'دائرة حساس معدل تدفق الهواء A',
 P0101:'نطاق أو أداء دائرة حساس معدل تدفق الهواء A',
 P0102:'إشارة دائرة حساس معدل تدفق الهواء A منخفضة',
 P0103:'إشارة دائرة حساس معدل تدفق الهواء A مرتفعة',
 P0105:'دائرة حساس ضغط مجمع السحب المطلق أو الضغط الجوي',
 P0106:'نطاق أو أداء دائرة حساس ضغط مجمع السحب المطلق أو الضغط الجوي',
 P0110:'دائرة حساس حرارة هواء السحب 1، صف الأسطوانات 1',
 P0112:'إشارة دائرة حساس حرارة هواء السحب 1 منخفضة، صف الأسطوانات 1',
 P0113:'إشارة دائرة حساس حرارة هواء السحب 1 مرتفعة، صف الأسطوانات 1',
 P0115:'دائرة حساس حرارة سائل تبريد المحرك 1',
 P0116:'نطاق أو أداء دائرة حساس حرارة سائل تبريد المحرك 1',
 P0117:'إشارة دائرة حساس حرارة سائل تبريد المحرك 1 منخفضة',
 P0118:'إشارة دائرة حساس حرارة سائل تبريد المحرك 1 مرتفعة',
 P0120:'دائرة حساس أو مفتاح موضع الخانق أو الدواسة A',
 P0121:'نطاق أو أداء دائرة حساس أو مفتاح موضع الخانق أو الدواسة A',
 P0122:'إشارة دائرة حساس أو مفتاح موضع الخانق أو الدواسة A منخفضة',
 P0123:'إشارة دائرة حساس أو مفتاح موضع الخانق أو الدواسة A مرتفعة',
 P0125:'حرارة سائل التبريد غير كافية لبدء التحكم المغلق في الوقود',
 P0128:'حرارة سائل التبريد أقل من درجة تنظيم الثرموستات',
 P0130:'دائرة حساس الأكسجين، صف الأسطوانات 1، الحساس 1',
 P0131:'جهد دائرة حساس الأكسجين منخفض، صف الأسطوانات 1، الحساس 1',
 P0132:'جهد دائرة حساس الأكسجين مرتفع، صف الأسطوانات 1، الحساس 1',
 P0133:'استجابة دائرة حساس الأكسجين بطيئة، صف الأسطوانات 1، الحساس 1',
 P0134:'لم يُرصد نشاط في دائرة حساس الأكسجين، صف الأسطوانات 1، الحساس 1',
 P0135:'دائرة سخان حساس الأكسجين، صف الأسطوانات 1، الحساس 1',
 P0136:'دائرة حساس الأكسجين، صف الأسطوانات 1، الحساس 2',
 P0141:'دائرة سخان حساس الأكسجين، صف الأسطوانات 1، الحساس 2',
 P0155:'دائرة سخان حساس الأكسجين، صف الأسطوانات 2، الحساس 1',
 P0170:'ضبط خليط الوقود، صف الأسطوانات 1',
 P0171:'خليط الهواء والوقود فقير أكثر من اللازم، صف الأسطوانات 1',
 P0172:'خليط الهواء والوقود غني أكثر من اللازم، صف الأسطوانات 1',
 P0174:'خليط الهواء والوقود فقير أكثر من اللازم، صف الأسطوانات 2',
 P0175:'خليط الهواء والوقود غني أكثر من اللازم، صف الأسطوانات 2',
 P0180:'دائرة حساس حرارة الوقود A',
 P0190:'دائرة حساس ضغط مسطرة الوقود A',
 P0191:'نطاق أو أداء دائرة حساس ضغط مسطرة الوقود A',
 P0200:'دائرة حاقن الوقود أو انقطاع فيها',
 P0201:'دائرة حاقن الوقود A للأسطوانة 1 أو انقطاع فيها',
 P0202:'دائرة حاقن الوقود A للأسطوانة 2 أو انقطاع فيها',
 P0203:'دائرة حاقن الوقود A للأسطوانة 3 أو انقطاع فيها',
 P0204:'دائرة حاقن الوقود A للأسطوانة 4 أو انقطاع فيها',
 P0217:'ارتفاع حرارة سائل تبريد المحرك عن الحد المقرر',
 P0220:'دائرة حساس أو مفتاح موضع الخانق أو الدواسة B',
 P0234:'ضغط شحن التيربو أو السوبرتشارجر A أعلى من المطلوب',
 P0236:'نطاق أو أداء دائرة حساس ضغط شحن التيربو أو السوبرتشارجر A',
 P0299:'ضغط شحن التيربو أو السوبرتشارجر A أقل من المطلوب',
 P0300:'رُصد تقطّع احتراق عشوائي أو في عدة أسطوانات',
 P0301:'رُصد تقطّع احتراق في الأسطوانة 1',
 P0302:'رُصد تقطّع احتراق في الأسطوانة 2',
 P0303:'رُصد تقطّع احتراق في الأسطوانة 3',
 P0304:'رُصد تقطّع احتراق في الأسطوانة 4',
 P0305:'رُصد تقطّع احتراق في الأسطوانة 5',
 P0306:'رُصد تقطّع احتراق في الأسطوانة 6',
 P0325:'دائرة حساس الطرق أو اهتزاز الاحتراق A',
 P0335:'دائرة حساس موضع عمود المرفق A',
 P0340:'دائرة حساس موضع عمود الكامات A، صف الأسطوانات 1 أو حساس مفرد',
 P0341:'نطاق أو أداء دائرة حساس موضع عمود الكامات A، صف الأسطوانات 1 أو حساس مفرد',
 P0350:'الدائرة الأولية أو الثانوية لملف الإشعال أو انقطاع فيها',
 P0400:'تدفق منظومة إعادة تدوير غازات العادم A',
 P0401:'رُصد تدفق غير كافٍ في منظومة إعادة تدوير غازات العادم A',
 P0402:'رُصد تدفق زائد في منظومة إعادة تدوير غازات العادم A',
 P0403:'دائرة التحكم في منظومة إعادة تدوير غازات العادم A أو انقطاع فيها',
 P0410:'منظومة حقن الهواء الثانوي A',
 P0420:'كفاءة المحوّل الحفّاز أقل من الحد، صف الأسطوانات 1',
 P0430:'كفاءة المحوّل الحفّاز أقل من الحد، صف الأسطوانات 2',
 P0440:'منظومة التحكم في أبخرة الوقود',
 P0441:'تدفق تطهير غير صحيح في منظومة أبخرة الوقود',
 P0442:'رُصد تسرب صغير في منظومة أبخرة الوقود',
 P0443:'دائرة صمام التحكم في تطهير أبخرة الوقود A',
 P0446:'دائرة التحكم في تهوية منظومة أبخرة الوقود',
 P0455:'رُصد تسرب كبير في منظومة أبخرة الوقود',
 P0456:'رُصد تسرب صغير جدًا في منظومة أبخرة الوقود',
 P0460:'دائرة حساس مستوى الوقود A',
 P0480:'دائرة التحكم في المروحة 1',
 P0496:'تدفق تطهير مرتفع في منظومة أبخرة الوقود',
 P0500:'دائرة حساس سرعة المركبة A',
 P0505:'منظومة التحكم في سرعة المحرك على السلانسيه',
 P0562:'جهد المنظومة منخفض',
 P0563:'جهد المنظومة مرتفع',
 P0606:'معالج وحدة التحكم',
 P0700:'منظومة التحكم في ناقل الحركة طلبت إضاءة لمبة الأعطال',
 P0715:'دائرة حساس سرعة عمود دخل ناقل الحركة A',
 P0720:'دائرة حساس سرعة عمود خرج ناقل الحركة',
 P0730:'نسبة ترس غير صحيحة',
 P0741:'خلل في أداء دائرة قابض محوّل العزم أو بقاؤه مفصولًا',
 P0750:'صمام تبديل النقلات الكهرومغناطيسي A',
 U0100:'فُقد الاتصال بوحدة تحكم المحرك أو مجموعة نقل الحركة A',
 U0101:'فُقد الاتصال بوحدة التحكم في ناقل الحركة',
 U0121:'فُقد الاتصال بوحدة التحكم في نظام منع انغلاق المكابح A',
 U0140:'فُقد الاتصال بوحدة التحكم في تجهيزات الهيكل'
});
const norm=value=>String(value||'').trim().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا')
 .replace(/[٠-٩۰-۹]/g,s=>String(s.charCodeAt(0)%16)).replace(/\s+/g,' ').toUpperCase();
function validate(data){
 if(!data||data.license!=='CC0-1.0'||data.verified_individually!==false||!Array.isArray(data.codes)||data.codes.length!==9533||data.count!==9533)throw Error('invalid-catalog-metadata');
 const found=new Set();
 for(const row of data.codes){if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!CODE.test(row[0])||typeof row[1]!=='string'||!row[1].trim()||row[1].length>200||found.has(row[0]))throw Error('invalid-catalog-row');found.add(row[0]);}
 return data.codes;
}
function prepare(rows){return rows.map(([code,description])=>{
 const descriptionAr=Object.hasOwn(ARABIC,code)?ARABIC[code]:null;
 return {code,description,descriptionAr,haystack:norm(description+' '+(descriptionAr||'')),system:code[0]};
});}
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
const DETAILS=new Set('P0016 P0087 P0101 P0106 P0116 P0128 P0133 P0135 P0171 P0172 P0191 P0217 P0299 P0300 P0301 P0302 P0303 P0304 P0335 P0401 P0420 P0430 P0442 P0455 P0456 P0480 P0562 P0563 P0700'.split(' '));
const DETAIL_SOURCE='https://github.com/foerbsnavi/obdex/tree/9ba1ffa095f3140d9e21b985b322ddea3134bb60';
const hasDetail=code=>DETAILS.has(norm(code));
function validateDetails(data){
 if(!Array.isArray(data?.records)||data.source!==DETAIL_SOURCE||data.sourceSha256!=='b160e9ea689a1c0aebb67867c7b8c98c0287897ef929efc071683b6a27364a71'||data.license!=='CC0-1.0'||data.records.length!==DETAILS.size)throw Error('invalid-detail-catalog');
 const rows=new Map(), validText=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n&& !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/iu.test(s);
 const validList=(v,limit,check)=>Array.isArray(v)&&v.length<=limit&&v.every(check);
 for(const row of data.records){
  if(!row||!DETAILS.has(row.code)||rows.has(row.code)||!validText(row.explanationEn,2200)||
   (row.explanationAr!=null&&!validText(row.explanationAr,600))||!validList(row.causesEn,8,s=>validText(s,300))||
   !validList(row.symptomsEn,8,s=>validText(s,300))||!validList(row.related,14,c=>typeof c==='string'&&CODE.test(c)&&c!==row.code)||
   (row.causesAr!=null&&(!validList(row.causesAr,8,s=>validText(s,300))||row.causesAr.length!==row.causesEn.length))||
   (row.checksAr!=null&&!validList(row.checksAr,8,s=>validText(s,300)))||
   (row.area!=null&&!(row.area&&validText(row.area.ar,80)&&validText(row.area.en,80))))throw Error('invalid-detail-row');
  rows.set(row.code,Object.freeze({explanationEn:row.explanationEn,explanationAr:row.explanationAr??null,causesEn:Object.freeze([...row.causesEn]),
   causesAr:row.causesAr?Object.freeze([...row.causesAr]):null,checksAr:row.checksAr?Object.freeze([...row.checksAr]):null,
   area:row.area?Object.freeze({ar:row.area.ar,en:row.area.en}):null,checksBasis:row.checksBasis==='derived-from-causes'?'derived-from-causes':null,
   symptomsEn:Object.freeze([...row.symptomsEn]),related:Object.freeze([...row.related]),source:DETAIL_SOURCE}));
 }
 return rows;
}
let detailCache=null;
async function detail(code,fetchImpl=root.fetch){
 const k=norm(code);if(!hasDetail(k))return null;
 if(!detailCache){detailCache=Promise.resolve().then(async()=>{
  const response=await fetchImpl('./knowledge-curated.json',{credentials:'same-origin'});if(!response.ok)throw Error('detail-catalog-unavailable');
  return validateDetails(await response.json());
 }).catch(error=>{detailCache=null;throw error})}
 return (await detailCache).get(k)||null;
}
const API=Object.freeze({SYSTEMS,CODE,norm,validate,prepare,search,hasDetail,detail,validateDetails});root.TablohDiagnostics=API;
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof globalThis!=='undefined'?globalThis:this);
