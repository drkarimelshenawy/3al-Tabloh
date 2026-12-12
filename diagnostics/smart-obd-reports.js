/* Standalone with the existing shared Garage DB; nothing is uploaded automatically. */
(function(root){'use strict';
 const clean=(v,n=85)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n):'';
 const MODES=['storedDtc','pendingDtc','permanentDtc'];
 const reportProfiles=()=>root.TablohObdProfiles||(typeof module==='object'&&module.exports?require('../assets/obd-profile-store.js'):null);
 const validDay=iso=>typeof iso==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(iso)&&Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso;
 const visibleVehicle=v=>clean(v.nickname||v.name)||[clean(v.make),clean(v.model),Number.isInteger(Number(v.year))&&Number(v.year)>0?String(v.year):''].filter(Boolean).join(' ');
 function assess(report,earlier=[]){
  const modes=MODES.filter(k=>Array.isArray(report?.[k])),stored=report?.storedDtc,pending=report?.pendingDtc,permanent=report?.permanentDtc;
  const known=new Set(modes.flatMap(k=>report[k]));
  const repeated=[...known].filter(c=>earlier.some(old=>Array.isArray(old.storedDtc)&&old.storedDtc.includes(c)));
  const incomplete=report?.readiness?.monitors?.filter(m=>m.supported&&!m.complete).length||0;
  let phase='insufficient';
  if(report?.readiness?.mil===true||stored?.length)phase='inspect';
  else if(pending?.length||permanent?.length||incomplete)phase='follow';
  else if(Array.isArray(stored)&&!stored.length&&!report?.readiness?.partial&&!MODES.some(k=>report?.dtcEvidence?.[k]?.partial===true))phase='noStored';
  return {phase,known:[...known],repeated,incomplete,answered:modes.length};
 }


 function compareSavedPair(reports,beforeId,afterId){
  if(!Array.isArray(reports)||typeof beforeId!=='string'||typeof afterId!=='string'||!beforeId||beforeId===afterId)return null;
  const list=reports.slice(0,20);
  const beforeRow=list.find(row=>row?.id===beforeId),afterRow=list.find(row=>row?.id===afterId);
  if(beforeRow?.vehicleId&&afterRow?.vehicleId&&beforeRow.vehicleId!==afterRow.vehicleId)return null;
  const profile=reportProfiles();
  const before=profile?.normalizeInspection(beforeRow),after=profile?.normalizeInspection(afterRow);
  if(!before||!after||before.at>=after.at)return null;
  const mode=(report,row,key)=>{
   const original=row[key],normalized=report[key];
   const malformed=Array.isArray(original)&&(original.length>256||Array.from(original).some(code=>typeof code!=='string'||!/^[PCBU][0-3][0-9A-F]{3}$/.test(code)));
   return {codes:normalized,complete:Array.isArray(normalized)&&report.dtcEvidence?.[key]?.partial!==true&&!malformed};
  };
  const mil=report=>report.readiness?.mil===true?'on':report.readiness?.mil===false&&!report.readiness.partial?'off':'unverified';
  return {beforeAt:before.at,afterAt:after.at,priorMil:mil(before),nextMil:mil(after),
   modes:MODES.map(key=>{
    const old=mode(before,beforeRow,key),fresh=mode(after,afterRow,key);
    return {key,priorComplete:old.complete,nextComplete:fresh.complete,
     added:old.complete&&fresh.codes?fresh.codes.filter(code=>!old.codes.includes(code)):null,
     notSeen:fresh.complete&&old.codes?old.codes.filter(code=>!fresh.codes.includes(code)):null,
     repeated:old.codes&&fresh.codes?fresh.codes.filter(code=>old.codes.includes(code)):null};
   })};
 }
 const validLink=(vehicleId,reportId)=>typeof vehicleId==='string'&&/^[A-Za-z0-9_.:-]{1,96}$/.test(vehicleId)&&typeof reportId==='string'&&/^[-a-zA-Z0-9]{10,64}$/.test(reportId);
 const planId=(vehicleId,reportId)=>'obd-review:'+vehicleId+':'+reportId;
 function followUpStatus(row,vehicleId,reportId){
  if(!validLink(vehicleId,reportId)||row?.id!==planId(vehicleId,reportId)||row.vehicleId!==vehicleId||row.source!=='obd-inspection'||row.sourceRef!==reportId)return null;
  return {state:row.status==='planned'?'planned':row.status==='completed'?'completed':'unknown',due:validDay(row.nextDueDate)?row.nextDueDate:null};
 }
 async function readFollowUp(garage,vehicleId,reportId){
  if(!validLink(vehicleId,reportId))throw Error('invalid-plan');
  const db=await garage.open();try{
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction(['vehicles','settings','maintenanceEntries'],'readonly');
    const cars=tx.objectStore('vehicles').getAll(),selected=tx.objectStore('settings').get('activeVehicleId');
    const req=tx.objectStore('maintenanceEntries').get(planId(vehicleId,reportId));
    tx.oncomplete=()=>{
     const rows=Array.isArray(cars.result)?cars.result:[],active=rows.find(v=>v.id===selected.result?.value)||rows.find(v=>v.status==='active')||rows[0];
     if(active?.id!==vehicleId){reject(Error('active-vehicle-changed'));return}
     resolve(followUpStatus(req.result,vehicleId,reportId));
    };
    tx.onabort=()=>reject(tx.error||Error('follow-up-read-failed'));
   });
  }finally{db.close()}
 }
 function makePlan(vehicleId,report,due,ar,now=Date.now()){
  if(!validDay(due)||!validLink(vehicleId,report?.id))throw Error('invalid-plan');
  const summary=assess(report);if(!['follow','inspect'].includes(summary.phase))throw Error('no-recommendation');
  const nowIso=new Date(now).toISOString();
  return {id:planId(vehicleId,report.id),vehicleId,recordedAt:nowIso,createdAt:nowIso,updatedAt:nowIso,
   type:ar?'متابعة فحص OBD':'OBD inspection follow-up',maintenanceKind:'repair',status:'planned',
   dueMode:'date',nextDueDate:due,nextDueOdometer:null,total:0,source:'obd-inspection',sourceRef:report.id,
   notes:(ar?'راجِع نتيجة الفحص قبل تغيير أي قطعة.':'Review inspection findings before replacing parts.')+
    (summary.known.length?' '+summary.known.slice(0,18).join(', '):'')};
 }
 async function savePlan(vehicleId,reportId,due,ar){
  const db=await root.TablohActiveVehicle.open();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings','maintenanceEntries'],'readwrite'),settings=tx.objectStore('settings'),plans=tx.objectStore('maintenanceEntries');
   const cars=tx.objectStore('vehicles').getAll(),selected=settings.get('activeVehicleId'),stored=settings.get('obdInspection:'+vehicleId);
   let reason=null,added=false;const abort=e=>{reason=e;tx.abort()};
   stored.onsuccess=()=>{
    try{
     const rows=cars.result||[],active=rows.find(v=>v.id===selected.result?.value)||rows.find(v=>v.status==='active')||rows[0];
     if(active?.id!==vehicleId)throw Error('active-vehicle-changed');
     const reference=stored.result?.value?.find(r=>r.id===reportId),report=root.TablohObdProfiles.normalizeInspection(reference);
     const plan=makePlan(vehicleId,report,due,ar);
     root.TablohCore.validateRow('maintenanceEntries',plan);
     plans.get(plan.id).onsuccess=e=>{if(e.target.result)return;added=true;plans.add(plan)};
    }catch(error){abort(error)}
   };
   tx.oncomplete=()=>resolve(added);tx.onabort=()=>reject(reason||tx.error||Error('save-failed'));
  })}finally{db.close()}
 }
 function reportSections(report,car,ar){
  const t=(a,e)=>ar?a:e, fmt=(value)=>new Intl.NumberFormat(ar?'ar-EG':'en',{maximumFractionDigits:1}).format(value), inspection=assess(report);
  const phases={inspect:t('مؤشرات تحتاج فحص','Findings need inspection'),follow:t('مؤشرات تحتاج متابعة','Follow-up recommended'),noStored:t('لم تظهر أكواد محفوظة في القراءة','No stored codes reported'),insufficient:t('البيانات غير كافية','Insufficient data')};
  const titles=[t('أعطال محفوظة','Stored DTCs'),t('أعطال معلقة','Pending DTCs'),t('أعطال دائمة','Permanent DTCs')];
  return [
   {text:t('تقرير تشخيص المركبة','Vehicle diagnostic report'),kind:'title'},
   {text:clean(car,140)||t('المركبة النشطة','Active vehicle'),kind:'heading'},
   {text:new Date(report.at).toLocaleString(ar?'ar-EG':'en'),kind:'detail'},
   {text:phases[inspection.phase],kind:'heading'},
   {text:t('النطاق: OBD-II القياسي للمحرك والانبعاثات. لا يشمل كل أنظمة السيارة.','Scope: standard OBD-II powertrain and emissions. Not a full-vehicle inspection.'),kind:'detail'},
   ...MODES.flatMap((key,index)=>{
    const value=report[key];
    return [{text:titles[index],kind:'heading'},...(Array.isArray(value)?value.length?Array.from({length:Math.ceil(value.length/8)},(_,i)=>({text:value.slice(i*8,i*8+8).join('  ·  '),dir:'ltr',kind:'detail'})):[{text:t('لم تُرجِع هذه القراءة أكوادًا','No codes reported by this check'),kind:'detail'}]:[{text:t('لم تُقرأ بيانات مؤكدة','No verified response'),kind:'detail'}]),
     ...(reportProfiles()?.diagnosticCodeLines(report,key,t)||[]).map(row=>({text:row.text,kind:'detail'}))];
   }),
   {text:t('لقطة وقت العطل','Freeze frame'),kind:'heading'},
   ...((Object.keys(report.freezeFrame).length)?Object.entries(report.freezeFrame).map(([k,v])=>({text:k+': '+(Array.isArray(v.dtc)?v.dtc.join(' / '):fmt(v.value)+' '+v.unit),dir:'ltr',kind:'detail'})):[{text:t('لم تُحفظ لقطة','No snapshot saved'),kind:'detail'}]),
   ...(reportProfiles()?.freezeFrameNotices(report,t)||[]).map(({pid,text})=>({text:pid+' · '+text,kind:'detail'})),
   {text:t('مراقبات الجاهزية','Readiness monitors'),kind:'heading'},
   {text:report.readiness?t('لمبة الأعطال: ','Malfunction indicator: ')+(report.readiness.mil?t('مضاءة','On'):report.readiness.partial?t('غير مؤكدة','Unverified'):t('غير مضاءة','Off'))+t(' · مراقبات غير مكتملة: ',' · Incomplete monitors: ')+fmt(inspection.incomplete):t('لم تُقرأ بيانات مؤكدة','No verified response'),kind:'detail'},
   ...(report.readiness?.partial?[{text:t('ردود الجاهزية جزئية؛ النتائج تخص الردود الصالحة فقط.','Partial readiness responses; results cover valid responses only.'),kind:'detail'}]:[]),
   ...((report.readiness?.monitors||[]).map(m=>({text:m.name+' — '+(m.complete?(report.readiness?.partial?'Complete in valid responses only':'Complete'):'Incomplete'),dir:'ltr',kind:'detail'}))),
   {text:t('عدم ظهور أكواد لا يثبت سلامة السيارة بالكامل.','No reported codes does not establish that the vehicle is fault-free.'),kind:'detail'}
  ];
 }

 // Shareable inspection table: no vehicle labels, IDs, adapter identifiers or raw replies.
 function inspectionCsv(value){
  const report=reportProfiles()?.normalizeInspection(value);
  if(!report)throw Error('inspection-unavailable');
  const rows=[];
  const add=(section,field,state,data='',unit='')=>rows.push([section,field,state,data,unit]);
  add('inspection','time_utc','recorded',new Date(report.at).toISOString());
  add('inspection','scope','recorded','standard OBD-II; not a full-vehicle inspection');
  for(const key of MODES){
   const list=report[key],partial=report.dtcEvidence?.[key]?.partial===true;
   add('dtc',key,partial?'partial':list===null?'unverified':list.length?'codes_reported':'no_codes_reported');
   for(const code of list??[])add('dtc',key,'code',code);
  }
  const readiness=report.readiness;
  add('readiness','mil',readiness?.mil?'on':!readiness||readiness.partial?'unverified':'off');
  add('readiness','coverage',!readiness?'unverified':readiness.partial?'partial':'reported');
  for(const item of readiness?.monitors??[])add('readiness',item.name,item.complete?readiness.partial?'complete_in_valid_replies':'complete':'incomplete');
  const frame=report.freezeFrame;
  const freezeEvidence=reportProfiles()?.normalizeFreezeEvidence(report.freezeFrameEvidence)||{};
  if(!Object.keys(frame).length&&!Object.keys(freezeEvidence).length)add('freeze_frame','snapshot','unavailable');
  for(const [pid,state] of Object.entries(freezeEvidence))add('freeze_frame',pid,state);
  for(const [pid,row] of Object.entries(frame)){
   if(Array.isArray(row.dtc)){
    if(!row.dtc.length)add('freeze_frame',pid,'no_codes_reported');
    for(const code of row.dtc)add('freeze_frame',pid,'trigger_code',code);
   }else add('freeze_frame',pid,'recorded',row.value,row.unit);
  }
  const cell=value=>{
   let text=String(value);
   // Protect spreadsheet readers: quoted strings can still be interpreted as formulas.
   if(typeof value==='string'&&/^[\s\uFEFF]*[=+\-@]/.test(text))text="'"+text;
   return '"'+text.replace(/"/g,'""')+'"';
  };
  return '\uFEFFsection,field,status,value,unit\r\n'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
 }
 // Browser text shaping renders Arabic before JPEG embedding. No fonts loaded externally.
 function renderPages(rows,ar,doc){
  const pages=[];let canvas,ctx,y;
  const page=()=>{canvas=doc.createElement('canvas');canvas.width=1240;canvas.height=1754;ctx=canvas.getContext('2d');if(!ctx)throw Error('canvas-unavailable');ctx.fillStyle='#f4f7fb';ctx.fillRect(0,0,1240,1754);ctx.fillStyle='#102a42';ctx.fillRect(0,0,1240,36);ctx.fillStyle='#135e65';ctx.fillRect(0,1737,1240,17);y=115;};
  const finish=()=>{const uri=canvas.toDataURL('image/jpeg',.86);if(!uri.startsWith('data:image/jpeg;base64,'))throw Error('jpeg-unavailable');pages.push(Uint8Array.from(root.atob(uri.split(',')[1]),c=>c.charCodeAt(0)))};
  page();
  for(const row of rows){
   const font=row.kind==='title'?'bold 56px system-ui':row.kind==='heading'?'bold 36px system-ui':'30px system-ui';
   const height=row.kind==='title'?84:row.kind==='heading'?58:46;
   const dir=row.dir|| (ar?'rtl':'ltr'), words=row.text.split(/\s+/);let line='';
   const set=()=>{ctx.font=font;ctx.fillStyle=row.kind==='detail'?'#273b52':'#102a42';ctx.textAlign=dir==='rtl'?'right':'left';ctx.direction=dir};
   const draw=()=>{if(y>1630){finish();page();set()}ctx.fillText(line,dir==='rtl'?1150:90,y,1060);y+=height;};
   set();for(const word of words){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>1060){draw();line=word}else{line=next}}
   if(line)draw();
  }
  finish();return pages;
 }
 function pdfFromPages(jpegs){
  if(!Array.isArray(jpegs)||!jpegs.length||jpegs.length>25||jpegs.some(b=>!(b instanceof Uint8Array)||b.length<4||b[0]!==255||b[1]!==216))throw Error('invalid-jpeg-pages');
  const encoder=new TextEncoder(),parts=[],offsets=[0];let total=0;
  function add(value){const b=typeof value==='string'?encoder.encode(value):value;parts.push(b);total+=b.byteLength}
  function object(id,body){offsets[id]=total;add(id+' 0 obj\n');for(const part of Array.isArray(body)?body:[body])add(part);add('\nendobj\n')}
  add('%PDF-1.4\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,'<< /Type /Pages /Count '+jpegs.length+' /Kids ['+jpegs.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
  jpegs.forEach((bytes,i)=>{
   const id=3+i*3,stream='q\n595 0 0 842 0 0 cm\n/Img Do\nQ\n';
   object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Img '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
   object(id+1,['<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n',bytes,'\nendstream']);
   object(id+2,'<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
  });
  const xref=total;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'});
 }
 if(typeof module==='object'&&module.exports){module.exports={assess,makePlan,reportSections,pdfFromPages,inspectionCsv,followUpStatus,readFollowUp,compareSavedPair};return}
 const doc=root.document;
 const boot=()=>{
  const host=doc.getElementById('smart-obd-report-hub'),profile=root.TablohObdProfiles,garage=root.TablohActiveVehicle;
  if(!host||!profile||!garage)return;
  const ar=doc.documentElement.lang!=='en',t=(a,e)=>ar?a:e;
  const node=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
  const btn=(text,action)=>{const e=node('button','smart-obd-action',text);e.type='button';e.onclick=action;return e};
  const section=node('section','smart-obd-history'),title=node('h2','',t('سجل الفحوصات','Inspection history'));
  const intro=node('p','smart-obd-muted',t('تقارير مركبتك النشطة فقط. لا تُرسل أو تُزامن تلقائيًا.','Reports for the active vehicle only. Nothing is shared or synced automatically.'));
  const status=node('p','smart-obd-report-status');status.setAttribute('role','status');
  const body=node('div','smart-obd-report-body');section.append(title,intro,status,body);host.append(section);
  let active=null,reports=[],coverage=[],mark=0,writing=false;
  async function load(){
   const token=++mark;active=null;reports=[];coverage=[];body.replaceChildren();status.textContent=t('جارٍ فتح سجل المركبة…','Opening your vehicle history…');
   try{
    const db=await garage.open();let v;try{v=(await garage.list(db)).active}finally{db.close()}
    const [list,profiles]=v?await Promise.all([profile.listInspections(v.id),profile.listCoverage(v.id)]):[[],[]];
    if(token!==mark)return;active=v;reports=list;coverage=profiles;status.textContent='';render();
   }catch{if(token===mark){status.textContent=t('سجل المركبات غير متاح هنا. افتح الجراج أولًا.','Garage history is unavailable here. Open Garage first.');render()}}
  }
  function fileDownload(blob,name){
   const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=name;doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function encodePdf(bytes){
   const chunks=[];for(let i=0;i<bytes.length;i+=12000)chunks.push(String.fromCharCode(...bytes.subarray(i,i+12000)));
   return root.btoa(chunks.join(''));
  }
  const nativeShare=()=>root.TablohPlatform?.type==='android-capacitor'&&typeof root.TablohPlatform.shareObdFile==='function';
  function savePDF(report,car){return pdfFromPages(renderPages(reportSections(report,visibleVehicle(car),ar),ar,doc))}
  async function shareOrSave(report,car,share=false){
   try{
    const pdf=savePDF(report,car),name='3al-tabloh-obd-report-'+new Date(report.at).toISOString().slice(0,10)+'.pdf';
    if(nativeShare()){const encoded=encodePdf(new Uint8Array(await pdf.arrayBuffer()));await root.TablohPlatform.shareObdFile(encoded,name);return}
    if(share&&typeof File==='function'){
     const file=new File([pdf],name,{type:'application/pdf'});
     if(root.navigator.canShare?.({files:[file]})){await root.navigator.share({files:[file]});return}
     status.textContent=t('المشاركة المباشرة غير متاحة هنا؛ يمكنك حفظ الملف.','Direct file sharing is unavailable here. You can save the PDF.');return;
    }
    fileDownload(pdf,name);
   }catch(error){if(error?.name!=='AbortError')status.textContent=t('تعذر تجهيز تقرير PDF.','Could not prepare the PDF report.')}
  }
  async function shareCsv(report,vehicleId){
   if(active?.id!==vehicleId)return;
   status.textContent='';
   try{
    const csv=inspectionCsv(report),name='3al-tabloh-obd-report-'+new Date(report.at).toISOString().slice(0,10)+'.csv';
    if(nativeShare())await root.TablohPlatform.shareObdFile(csv,name);
    else fileDownload(new Blob([csv],{type:'text/csv;charset=utf-8'}),name);
   }catch(error){if(error?.name!=='AbortError')status.textContent=t('تعذر تجهيز تقرير CSV.','Could not prepare the CSV report.')}
  }
  const phaseLabel={inspect:t('يحتاج فحص','Needs inspection'),follow:t('يحتاج متابعة','Needs follow-up'),noStored:t('لا أعطال محفوظة في القراءة','No stored codes reported'),insufficient:t('بيانات غير كافية','Insufficient data')};
  function labelValue(kind,value){
   return node('p','smart-obd-muted',kind+': '+(Array.isArray(value)?value.length?value.join(' · '):t('لا أكواد في القراءة','No codes reported'):t('لم تُقرأ بيانات مؤكدة','No verified response')));
  }
  function makeBackupBox(car){
   const box=node('details','smart-obd-detail'),head=node('summary','',t('نسخ احتياطي محلي مشفّر','Encrypted local backup'));
   const explain=node('p','smart-obd-muted',t('للسجل فقط، ولنفس المركبة بعد نقل الجراج. لا يُرفع تلقائيًا. استخدم عبارة مرور لا تقل عن ١٢ حرفًا.','Reports only, for the same vehicle after moving Garage data. Not uploaded. Use a passphrase of at least 12 characters.'));
   const pass=node('input');pass.type='password';pass.autocomplete='off';pass.maxLength=1024;pass.setAttribute('aria-label',t('عبارة مرور النسخة','Backup passphrase'));
   const file=node('input');file.type='file';file.accept='.altobd,application/json';file.setAttribute('aria-label',t('ملف النسخة المشفرة','Encrypted backup file'));
   const controls=node('div','smart-obd-report-actions'),cipher=root.AlTablohEncryptedTransfer;let preview=null;
   const restore=btn(t('دمج النسخة بعد المراجعة','Merge reviewed backup'),async()=>{
    if(!preview||writing||active?.id!==car.id)return;
    if(!root.confirm(t('تدمج تقارير النسخة دي مع السجل؟ مش هنستبدل التقارير بنفس المعرف.','Merge these reports into the log? Matching local reports will not be replaced.')))return;
    try{writing=true;restore.disabled=true;await profile.restoreInspections(car.id,preview);await load();status.textContent=t('تم دمج سجل الفحوصات المحلي.','Local inspection reports merged.')}
    catch{status.textContent=t('تعذر دمج النسخة.','Could not merge backup.')}finally{writing=false;preview=null;restore.hidden=true}
   });restore.hidden=true;
   const exportBtn=btn(t('حفظ نسخة مشفّرة','Save encrypted backup'),async()=>{
    if(writing||!cipher||active?.id!==car.id||!reports.length)return;const password=pass.value;pass.value='';
    try{writing=true;const payload=profile.inspectionsBackup(car.id,reports),encrypted=await cipher.encrypt(payload,password);if(active?.id!==car.id)return;
     const filename='3al-tabloh-obd-backup-'+new Date().toISOString().slice(0,10)+'.altobd';
     if(nativeShare())await root.TablohPlatform.shareObdFile(encrypted,filename);
     else fileDownload(new Blob([encrypted],{type:'application/json'}),filename);}
    catch{status.textContent=t('تعذر التشفير. راجع عبارة المرور.','Encryption failed. Check the passphrase.')}finally{writing=false}
   });exportBtn.disabled=!cipher||!reports.length;
   const inspect=btn(t('فتح ومعاينة النسخة','Open and review backup'),async()=>{
    if(writing||!cipher||active?.id!==car.id)return;preview=null;restore.hidden=true;
    const source=file.files?.[0],password=pass.value;pass.value='';
    if(!source||source.size>2000000){status.textContent=t('اختر ملف نسخة صالحًا.','Select a valid backup file.');return}
    try{writing=true;const payload=await cipher.decrypt(await source.text(),password);if(active?.id!==car.id)return;
     const rows=profile.verifyInspectionBackup(payload,car.id);preview=payload;restore.hidden=false;restore.disabled=false;
     status.textContent=t('تقارير جاهزة للمراجعة: ','Reports ready for review: ')+rows.length;}
    catch{status.textContent=t('النسخة لا تخص المركبة النشطة، أو الملف/عبارة المرور غير صالحين.','Wrong vehicle, invalid file or incorrect passphrase.')}finally{writing=false}
   });inspect.disabled=!cipher;
   file.onchange=()=>{preview=null;restore.hidden=true};controls.append(exportBtn,inspect,restore);
   box.append(head,explain,pass,file,controls);return box;
  }

  function makeComparison(car,list){
   const box=node('details','smart-obd-detail'),header=node('summary','',t('مقارنة فحصين محفوظين','Compare two saved inspections'));
   const labelBefore=node('label','',t('الفحص الأقدم','Earlier inspection')),labelAfter=node('label','',t('الفحص الأحدث','Later inspection'));
   const before=node('select'),after=node('select'),choices=node('div','smart-obd-report-actions'),output=node('div','smart-obd-report-lines');
   const format=new Intl.DateTimeFormat(ar?'ar-EG':'en',{dateStyle:'short',timeStyle:'medium'});
   for(const item of list){
    for(const select of [before,after]){const option=node('option','',format.format(item.at));option.value=item.id;select.append(option)}
   }
   before.value=list[1].id;after.value=list[0].id;
   labelBefore.append(before);labelAfter.append(after);output.setAttribute('role','status');
   const textOfCodes=value=>value===null?t('المقارنة غير مؤكدة','Comparison unverified'):value.length?value.join(' · '):t('لا توجد في الردود المقارَنة','None in the compared replies');
   const compare=btn(t('قارن الفحصين','Compare inspections'),()=>{
    if(active?.id!==car.id||doc.hidden)return;
    output.replaceChildren();
    const pair=compareSavedPair(list,before.value,after.value);
    if(!pair){output.textContent=t('اختر فحصين مختلفين، الأقدم أولًا.','Choose different inspections, earlier first.');return}
    const mil={on:t('مضيئة','On'),off:t('غير مضيئة','Off'),unverified:t('غير مؤكدة','Unverified')};
    output.append(node('p','smart-obd-muted',t('لمبة الأعطال: ','Check-engine light: ')+mil[pair.priorMil]+' → '+mil[pair.nextMil]));
    const names={storedDtc:t('محفوظة','Stored'),pendingDtc:t('معلقة','Pending'),permanentDtc:t('دائمة','Permanent')};
    for(const item of pair.modes){
     output.append(node('strong','',names[item.key]));
     if(!item.priorComplete||!item.nextComplete)output.append(node('p','smart-obd-muted',t('ردود غير مكتملة أو غير مؤكدة.','Some replies are incomplete or unverified.')));
     output.append(node('p','smart-obd-muted',t('ظهرت في الفحص الأحدث: ','Reported in the later scan: ')+textOfCodes(item.added)),
      node('p','smart-obd-muted',t('ظهرت في الفحصين: ','Reported in both scans: ')+textOfCodes(item.repeated)),
      node('p','smart-obd-muted',t('لم تظهر مجددًا: ','Not reported again: ')+textOfCodes(item.notSeen)));
    }
    output.append(node('p','smart-obd-muted',t('عدم ظهور كود مرة أخرى مش دليل إن العطل اتصلح.','A code not reported again is not proof of repair.')));
   });
   for(const select of [before,after])select.onchange=()=>output.replaceChildren();
   choices.append(labelBefore,labelAfter,compare);box.append(header,choices,output);return box;
  }
  function render(){
   body.replaceChildren();
   if(!active){const a=node('a','smart-obd-action',t('افتح الجراج لاختيار مركبة','Open Garage to select a vehicle'));a.href='../index.html#/cars';body.append(a);return}
   const car=active,heading=node('p','smart-obd-vehicle-name',visibleVehicle(car)||t('المركبة النشطة','Active vehicle'));body.append(heading);
   if(coverage[0]){
    const c=coverage[0],block=node('details','smart-obd-detail'),h=node('summary','',t('إمكانيات آخر جلسة محفوظة','Most recent saved capabilities')),list=node('dl','smart-obd-coverage');
    const names={mode01:t('بيانات حية','Live data'),readiness:t('الجاهزية','Readiness'),storedCodes:t('أعطال محفوظة','Stored DTCs'),pendingCodes:t('أعطال معلقة','Pending DTCs'),permanentCodes:t('أعطال دائمة','Permanent DTCs'),freezeFrame:t('لقطة العطل','Freeze frame'),mode05:'Mode 05',mode06:'Mode 06',mode09:'Mode 09',clearCodes:t('مسح الأعطال','Clear codes')};
    const states={supported:t('استجاب في الفحص','Responded in scan'),unsupported:t('غير مدعوم','Unsupported'),unknown:t('غير مؤكد','Unknown'),disabled:t('غير مفعّل','Disabled'),temporarilyUnavailable:t('غير متاح مؤقتًا','Temporarily unavailable'),hardwareLimited:t('محدود بالمحوّل','Adapter limited'),vehicleLimited:t('محدود بالمركبة','Vehicle limited')};
    for(const [key,label] of Object.entries(names))list.append(node('dt','',label),node('dd','',states[c.states[key]]||states.unknown));
    block.append(h,node('p','smart-obd-muted',c.transport.toUpperCase()+(c.protocol?' · '+c.protocol:'')),list,node('p','smart-obd-muted',t('حساسات معلنة في خرائط الدعم: ','PIDs reported in support maps: ')+c.supportedPids.length+t(' · قراءات مؤكدة: ',' · Confirmed readings: ')+c.observedPids.length));body.append(block);
   }
   if(!reports.length)body.append(node('p','smart-obd-muted',t('مفيش فحوصات محفوظة. احفظ أول نتيجة من لوحة OBD.','No reports saved. Save the first scan from the live OBD panel.')));
   if(reports.length>1)body.append(makeComparison(car,reports));
   for(const [index,report] of reports.entries()){
    const analysis=assess(report,reports.slice(index+1)),box=node('details','smart-obd-detail');box.open=index===0;
    const head=node('summary','',new Date(report.at).toLocaleString(ar?'ar-EG':'en')+' · '+phaseLabel[analysis.phase]);
    const group=node('div','smart-obd-report-lines');
    const labels=[t('محفوظة','Stored'),t('معلقة','Pending'),t('دائمة','Permanent')];
    MODES.forEach((k,i)=>{
     group.append(labelValue(labels[i],report[k]));
     for(const row of profile.diagnosticCodeLines(report,k,t)){const line=node('p','smart-obd-muted',row.text);line.dir=row.dir;group.append(line);}
    });
    if(analysis.repeated.length)group.append(labelValue(t('أكواد ظهرت في فحص أقدم','Codes seen in an earlier scan'),analysis.repeated));
    if(analysis.incomplete)group.append(node('p','smart-obd-muted',t('مراقبات جاهزية غير مكتملة: ','Incomplete readiness monitors: ')+analysis.incomplete));
    const comparison=profile.compareInspections(report,reports[index+1]);
    if(comparison){
     if(comparison.added!==null)group.append(labelValue(t('جديدة مقابل الفحص السابق','New since previous scan'),comparison.added));
     if(comparison.notSeen!==null)group.append(labelValue(t('لم تظهر مجددًا (مش دليل إصلاح)','Not reported again (not proof of repair)'),comparison.notSeen));
    }
    const freezeNotices=profile.freezeFrameNotices?.(report,t)||[];
    if(Object.keys(report.freezeFrame).length||freezeNotices.length){
     const freeze=node('details','smart-obd-freeze');freeze.append(node('summary','',t('لقطة وقت العطل','Freeze frame')));
     for(const [k,v] of Object.entries(report.freezeFrame))freeze.append(node('p','',k+' · '+(Array.isArray(v.dtc)?v.dtc.join(', '):v.value+' '+v.unit)));
     for(const {pid,text} of freezeNotices)freeze.append(node('p','',pid+' · '+text));
     group.append(freeze);
    }
    const actions=node('div','smart-obd-report-actions');
    actions.append(btn(nativeShare()?t('حفظ أو مشاركة PDF','Save or share PDF'):t('حفظ PDF','Save PDF'),()=>void shareOrSave(report,car)));
    if(!nativeShare())actions.append(btn(t('مشاركة PDF','Share PDF'),()=>void shareOrSave(report,car,true)));
    actions.append(btn(nativeShare()?t('حفظ أو مشاركة CSV','Save or share CSV'):t('حفظ CSV','Save CSV'),()=>void shareCsv(report,car.id)));
    if(['follow','inspect'].includes(analysis.phase)){
     const due=node('input');due.type='date';due.setAttribute('aria-label',t('موعد متابعة الفحص','Inspection follow-up date'));
     const linked=node('p','smart-obd-muted');linked.setAttribute('role','status');
     const openPlan=node('a','smart-obd-action',t('افتح الصيانة في الجراج','Open Garage maintenance'));
     openPlan.href='../index.html#/maintenance';openPlan.hidden=true;
     let readingFollowUp=false;
     const paintFollowUp=found=>{
      linked.textContent=found?.state==='planned'?t('متابعة مخططة','Follow-up planned')+(found.due?' · '+found.due:''):
       found?.state==='completed'?t('المتابعة مسجّلة كمكتملة في الجراج؛ ده مش تأكيد إن العطل اتصلح.','Garage marks the follow-up complete; this does not confirm the fault is repaired.'):
       found?t('المتابعة موجودة، لكن حالتها مش مؤكدة.','A follow-up exists, but its status is unverified.'):
       t('مفيش متابعة مرتبطة بالفحص ده.','No follow-up linked to this inspection.');
      openPlan.hidden=!found;
     };
     async function refreshFollowUp(){
      if(readingFollowUp||active?.id!==car.id||doc.hidden)return;
      readingFollowUp=true;const token=mark;
      try{const found=await readFollowUp(garage,car.id,report.id);if(token===mark&&active?.id===car.id&&!doc.hidden)paintFollowUp(found)}
      catch{if(token===mark&&active?.id===car.id&&!doc.hidden)linked.textContent=t('تعذّر قراءة حالة المتابعة.','Could not read follow-up status.')}
      finally{readingFollowUp=false}
     }
     const check=btn(t('حالة متابعة الصيانة','Check maintenance follow-up'),()=>void refreshFollowUp());
     const save=btn(t('أضف متابعة للصيانة','Add maintenance follow-up'),async()=>{
      if(writing||active?.id!==car.id)return;
      if(!validDay(due.value)){status.textContent=t('حدد تاريخ المتابعة الأول.','Choose a follow-up date first.');due.focus();return}
      if(!root.confirm(t('تضيف متابعة فحص للجراج في التاريخ ده؟ مش هنسجل إصلاح ولا نغيّر جدول المصنع.','Add this follow-up to Garage for the selected date? This does not record a repair or change the service schedule.')))return;
      try{writing=true;save.disabled=true;const added=await savePlan(car.id,report.id,due.value,ar);
       status.textContent=added?t('اتضافت متابعة الفحص لخطة الصيانة.','Inspection follow-up added to the maintenance plan.'):t('المتابعة موجودة بالفعل في خطة الصيانة.','This follow-up already exists in your plan.');}
      catch{status.textContent=t('تعذر الحفظ. تأكد إن المركبة والفحص لسه متاحين.','Could not save. Check the vehicle and inspection are still available.')}
      finally{writing=false;save.disabled=false}
      void refreshFollowUp();
     });actions.append(due,save,check,openPlan,linked);
    }
    box.append(head,group,actions);body.append(box);
   }
   body.append(makeBackupBox(car));
  }
  root.addEventListener('tabloh-active-vehicle',load);root.addEventListener('tabloh-obd-view-overview',load);root.addEventListener('pageshow',()=>{if(active)void load()});void load();
 };
 if(doc?.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else if(doc)boot();
})(typeof globalThis!=='undefined'?globalThis:this);
