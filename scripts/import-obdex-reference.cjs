'use strict';
/* Offline bootstrap only: source bytes must match the reviewed OBDex deployment. */
const fs=require('node:fs'), crypto=require('node:crypto');
const PIN=Object.freeze({
 commit:'9ba1ffa095f3140d9e21b985b322ddea3134bb60',
 source:'https://github.com/foerbsnavi/obdex/tree/9ba1ffa095f3140d9e21b985b322ddea3134bb60',
 genericSha256:'b160e9ea689a1c0aebb67867c7b8c98c0287897ef929efc071683b6a27364a71',
 metaSha256:'4af17dfa8fe8f9fcb29a1bfe9c405ef034317b27c60289bf4438173e163f6271',
 generatedAt:'2026-11-07T13:44:03.324Z',license:'CC0-1.0',count:9533
});
const CODE=/^[PBCU][0-3][0-9A-F]{3}$/;
const safeText=(text,max)=>typeof text==='string'?text.trim().replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').slice(0,max):'';
const genericCode=code=>typeof code==='string'&&CODE.test(code)&&code[1]!=='1'&&(!(code[1]==='2')||code[0]==='P')&&(!(code[0]==='P'&&code[1]==='3')||code[2]==='4'||code[2]==='9');
const sha=buffer=>crypto.createHash('sha256').update(buffer).digest('hex');
const curated=Object.freeze({
 P0016:['The engine module found that crankshaft and camshaft timing signals disagree. A code alone does not distinguish timing alignment from a signal fault.','وحدة المحرك لاحظت عدم توافق توقيت عمود المرفق وعمود الكامات. الكود وحده لا يفرق بين خلل التوقيت وخلل الإشارة.'],
 P0087:['Reported fuel pressure is below the requested value. Low pressure can originate in supply, regulation, a leak or an incorrect reading.','ضغط الوقود المقروء أقل من المطلوب. قد يكون السبب في التغذية أو تنظيم الضغط أو تسرب أو قراءة غير صحيحة.'],
 P0101:['Measured air flow does not fit the expected operating range. The intake or its wiring may be involved, not just the sensor.','قراءة تدفق الهواء لا تتوافق مع نطاق التشغيل المتوقع. السبب قد يكون في مجرى الهواء أو التوصيلات، وليس الحساس وحده.'],
 P0106:['Reported pressure does not fit the operating conditions. The code can reflect either actual intake pressure or a faulty signal.','ضغط الهواء المقروء لا يتوافق مع ظروف التشغيل. قد يعكس الكود ضغطًا فعليًا غير متوقع أو خللًا في الإشارة.'],
 P0116:['Coolant temperature changed or read differently from what was expected for the operating conditions. Verify the reading rather than assuming the sensor failed.','قراءة حرارة سائل التبريد لا تتوافق مع المتوقع لظروف التشغيل. لا يعني ذلك وحده أن الحساس تالف.'],
 P0128:['The engine warmed more slowly than expected or remained below its thermostat-regulated temperature. Coolant level, the reading and operating conditions can also matter.','المحرك لم يصل لدرجة الحرارة المتوقعة خلال الوقت المناسب. الحالة قد ترتبط بالثرموستات أو بمستوى السائل أو القراءة وظروف التشغيل.'],
 P0133:['The upstream oxygen sensor signal reacted more slowly than expected. A sensor, exhaust leak or mixture issue can produce this result.','استجابة حساس الأكسجين قبل المحوّل الحفّاز أبطأ من المتوقع. قد تكون المشكلة في الحساس أو تسرب العادم أو الخليط.'],
 P0135:['The engine module detected a heater circuit issue at the upstream oxygen sensor in bank 1. This is not proof that the sensor itself failed.','وحدة المحرك رصدت خللًا في دائرة سخان حساس الأكسجين قبل المحوّل الحفّاز في الصف الأول. لا يثبت الكود تلف الحساس نفسه.'],
 P0171:['The engine module had to add fuel beyond its expected range on bank 1. A lean indication can also come from an incorrect measurement.','وحدة المحرك احتاجت تضيف وقودًا أكثر من المتوقع في الصف الأول. أحيانًا تكون إشارة الخليط الفقير ناتجة عن قراءة خاطئة.'],
 P0172:['The engine module had to remove fuel beyond its expected range on bank 1. A rich indication can also come from an incorrect measurement.','وحدة المحرك احتاجت تقلل الوقود أكثر من المتوقع في الصف الأول. أحيانًا تكون إشارة الخليط الغني ناتجة عن قراءة خاطئة.'],
 P0191:['Fuel rail pressure feedback did not behave as expected. The code does not distinguish a genuine pressure problem from sensing or wiring.','إشارة ضغط مسطرة الوقود لم تعمل في النطاق المتوقع. الكود لا يفرق وحده بين خلل فعلي في الضغط وخلل الحساس أو الأسلاك.'],
 P0217:['The engine module recorded a coolant overtemperature condition. The stored code alone does not establish whether the engine is still overheating.','وحدة المحرك سجلت ارتفاع حرارة سائل التبريد. الكود المخزّن وحده لا يثبت أن الحرارة ما زالت مرتفعة الآن.'],
 P0299:['Measured boost fell below the expected level. An air leak, control issue or sensor problem can also cause an underboost indication.','ضغط الشحن المقروء أقل من المطلوب. تسرب الهواء أو خلل التحكم أو الحساس قد يعطي النتيجة نفسها.'],
 P0300:['The engine module detected irregular combustion affecting one or more cylinders without consistently identifying a single cylinder.','وحدة المحرك رصدت تقطع احتراق عشوائيًا أو في عدة أسطوانات من غير تحديد أسطوانة واحدة باستمرار.'],
 P0301:['Misfire was detected in cylinder 1. It can come from ignition, fuel delivery, air or a mechanical problem.','رُصد تقطع احتراق في الأسطوانة 1. الاحتمالات تشمل الإشعال والوقود والهواء أو مشكلة ميكانيكية.'],
 P0302:['Misfire was detected in cylinder 2. It can come from ignition, fuel delivery, air or a mechanical problem.','رُصد تقطع احتراق في الأسطوانة 2. الاحتمالات تشمل الإشعال والوقود والهواء أو مشكلة ميكانيكية.'],
 P0303:['Misfire was detected in cylinder 3. It can come from ignition, fuel delivery, air or a mechanical problem.','رُصد تقطع احتراق في الأسطوانة 3. الاحتمالات تشمل الإشعال والوقود والهواء أو مشكلة ميكانيكية.'],
 P0304:['Misfire was detected in cylinder 4. It can come from ignition, fuel delivery, air or a mechanical problem.','رُصد تقطع احتراق في الأسطوانة 4. الاحتمالات تشمل الإشعال والوقود والهواء أو مشكلة ميكانيكية.'],
 P0335:['The engine module detected an issue with the crankshaft position signal circuit. The sensor, its supply, wiring and signal source are distinct possibilities.','وحدة المحرك رصدت خللًا في دائرة إشارة موضع عمود المرفق. الحساس وتغذيته والأسلاك ومصدر الإشارة احتمالات منفصلة.'],
 P0401:['The vehicle measured insufficient exhaust-gas recirculation. A restriction, control issue or incorrect measurement can set this code.','المركبة رصدت تدفقًا غير كافٍ في إعادة تدوير غازات العادم. قد يرجع ذلك لانسداد أو خلل في التحكم أو القراءة.'],
 P0420:['The bank 1 catalyst monitor fell below its threshold. Check related faults before concluding the converter itself is damaged.','مراقبة كفاءة المحوّل الحفّاز في الصف الأول نزلت عن الحد المقرر. الأكواد المرتبطة مهمة قبل الحكم على المحوّل نفسه.'],
 P0430:['The bank 2 catalyst monitor fell below its threshold. Check related faults before concluding the converter itself is damaged.','مراقبة كفاءة المحوّل الحفّاز في الصف الثاني نزلت عن الحد المقرر. الأكواد المرتبطة مهمة قبل الحكم على المحوّل نفسه.'],
 P0442:['The fuel-vapour system monitor found signs of a small leak. The code does not specify the leak location.','مراقبة منظومة أبخرة الوقود رصدت مؤشرات تسرب صغير. الكود لا يحدد مكانه.'],
 P0455:['The fuel-vapour system monitor found signs of a large leak. The code does not specify the leak location.','مراقبة منظومة أبخرة الوقود رصدت مؤشرات تسرب كبير. الكود لا يحدد مكانه.'],
 P0456:['The fuel-vapour system monitor found signs of a very small leak. The code does not specify the leak location.','مراقبة منظومة أبخرة الوقود رصدت مؤشرات تسرب صغير جدًا. الكود لا يحدد مكانه.'],
 P0480:['The vehicle detected an issue in fan 1 control. The code does not establish whether the problem is the fan itself, control circuit or supply.','المركبة رصدت خللًا في تحكم المروحة 1. الكود لا يحدد إذا كان السبب في المروحة أو دائرة التحكم أو التغذية.'],
 P0562:['An ECU saw low system voltage. This observation alone does not measure battery condition.','وحدة تحكم رصدت انخفاض جهد المنظومة. القراءة وحدها لا تقيس صحة البطارية.'],
 P0563:['An ECU saw high system voltage. This observation alone does not identify the part responsible or measure battery condition.','وحدة تحكم رصدت ارتفاع جهد المنظومة. القراءة وحدها لا تحدد القطعة المسببة ولا تقيس صحة البطارية.'],
 P0700:['The transmission module requested the malfunction indicator. This code does not contain the underlying transmission fault.','وحدة ناقل الحركة طلبت تشغيل لمبة الأعطال. الكود لا يحتوي على تفاصيل العطل الأساسي داخل الناقل.']
});
function normalize(source){
 if(!Array.isArray(source)||source.length!==PIN.count)throw Error('unexpected OBDex row count');
 const rows=new Map();
 for(const row of source){
  const code=row?.code,title=safeText(row?.title?.en,201);
  if(typeof code!=='string'||!CODE.test(code)||!title||title.length>200||rows.has(code))throw Error('invalid/duplicate OBDex entry: '+code);
  rows.set(code,{title,row});
 }
 return rows;
}
function cleanList(list,reader){
 return [...new Set((Array.isArray(list)?list:[]).map(x=>safeText(reader(x),300).replace(/ \(sensor must be replaced\)$/i,'')).filter(Boolean))].slice(0,8);
}
function generate(rows){
 const records=[];
 for(const [code,[explanationEn,explanationAr]] of Object.entries(curated)){
  const row=rows.get(code)?.row;if(!row||!genericCode(code)||!row.reviewed||!Array.isArray(row.sources)||!row.sources.some(x=>typeof x==='string'&&x.startsWith('https://')))throw Error('missing independently sourced upstream row '+code);
  const causesEn=cleanList(row.common_causes,v=>v?.label?.en),symptomsEn=cleanList(row.symptoms,v=>v?.en);
  const related=[...new Set((row.related_codes||[]).filter(c=>c!==code&&rows.has(c)&&genericCode(c)))].slice(0,14);
  records.push({code,explanationEn,explanationAr,causesEn,symptomsEn,related});
 }
 return {source:PIN.source,license:PIN.license,sourceSha256:PIN.genericSha256,records};
}
function compare(rows,bundled){
 if(!Array.isArray(bundled?.codes)||bundled.codes.length!==PIN.count)throw Error('unexpected baseline');
 const original=new Map(bundled.codes),conflicts=[],missing=[];
 if(original.size!==PIN.count)throw Error('duplicate baseline');
 for(const [code,{title}] of rows){if(!original.has(code))missing.push(code);else if(original.get(code)!==title)conflicts.push(code)}
 return {officialRows:rows.size,baselineRows:original.size,matching:original.size-conflicts.length-missing.length,conflicts,missing};
}
if(require.main===module){
 const [upstream,meta,output,basis]=process.argv.slice(2);
 if(!output)throw Error('Usage: node scripts/import-obdex-reference.cjs <generic.min.json> <meta.json> <knowledge-curated.json> [bundled-codes.json]');
 const bytes=fs.readFileSync(upstream),metadata=fs.readFileSync(meta);
 if(sha(bytes)!==PIN.genericSha256||sha(metadata)!==PIN.metaSha256)throw Error('OBDex input digest mismatch: verify the pinned deployment before importing');
 const manifest=JSON.parse(metadata);
 if(manifest.license!==PIN.license||manifest.generated_at!==PIN.generatedAt||manifest.counts?.generic?.total!==PIN.count)throw Error('OBDex metadata mismatch');
 const rows=normalize(JSON.parse(bytes)),result=generate(rows);
 if(basis){const audit=compare(rows,JSON.parse(fs.readFileSync(basis)));console.log(JSON.stringify(audit));if(audit.missing.length||result.records.some(x=>audit.conflicts.includes(x.code)))throw Error('unsupported title conflict in a curated code')}
 fs.writeFileSync(output,JSON.stringify(result)+'\n');
 console.log(JSON.stringify({sourceRows:rows.size,detailRows:result.records.length,detailArabic:result.records.filter(r=>r.explanationAr).length,excludedFromDetail:rows.size-result.records.length,outputSha256:sha(fs.readFileSync(output))}));
}
module.exports={PIN,normalize,generate,compare};
