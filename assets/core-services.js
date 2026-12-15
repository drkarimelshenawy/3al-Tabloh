/* v0.9.8.8: pure data validation, financial ledger and portable encrypted backups. */
(()=>{'use strict';
const numericKeys=new Set(['currentOdometer','odometer','reading','purchaseOdometer','purchasePrice','amount','total','cost','liters','pricePerLiter','quantity','pricePerUnit','partsCost','laborCost','nextKm','nextMonths','nextDueOdometer','remindDays','year']);
function validDate(value){if(typeof value!=='string')return false;const m=/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2}))?$/.exec(value);if(!m)return false;const [_,year,month,day,hour,minute,second,,zone]=m;const t=new Date(Date.UTC(+year,+month-1,+day));if(!Number.isFinite(t.getTime())||t.toISOString().slice(0,10)!==value.slice(0,10))return false;if(hour===undefined)return true;if(+hour>23||+minute>59||+second>59)return false;if(zone!=='Z'&&(+zone.slice(1,3)>23||+zone.slice(4,6)>59))return false;return Number.isFinite(Date.parse(value))}
function calendarDays(value,today){if(!value)return null;if(!validDate(String(value))||!validDate(today))return null;return Math.round((Date.parse(String(value).slice(0,10)+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000)}
function safeMedia(value,pdf=false){if(typeof value!=='string'||value.length>24*1024*1024)return '';const m=/^data:(image\/(?:jpeg|png|webp|gif)|application\/pdf);base64,([A-Za-z0-9+/]*={0,2})$/.exec(value);if(!m||(!pdf&&m[1]==='application/pdf')||m[2].length%4)return '';try{let b=atob(m[2].slice(0,32));let good=m[1]==='image/jpeg'?b.charCodeAt(0)===255&&b.charCodeAt(1)===216:m[1]==='image/png'?b.startsWith('\x89PNG\r\n\x1a\n'):m[1]==='image/gif'?/^GIF8[79]a/.test(b):m[1]==='image/webp'?b.startsWith('RIFF')&&b.slice(8,12)==='WEBP':b.startsWith('%PDF-');return good?value:''}catch{return ''}}

/* Independent local driver records; embedded in the existing settings store. */
function validateDrivers(value){
 if(!value||value.version!==1||!Array.isArray(value.drivers)||value.drivers.length>100)throw Error('invalid-driver-store');
 const ids=new Set(),numbers=new Set(),sources=new Set();
 for(const d of value.drivers){
  if(!d||typeof d!=='object'||Array.isArray(d)||typeof d.id!=='string'||!/^[A-Za-z0-9_.:\-]{1,200}$/.test(d.id)||ids.has(d.id))throw Error('invalid-driver-id');
  ids.add(d.id);
  if(typeof d.name!=='string'||!d.name.trim()||d.name.length>120)throw Error('invalid-driver-name');
  if(typeof d.notes!=='string'||d.notes.length>2000)throw Error('invalid-driver-notes');
  if(!Array.isArray(d.vehicleIds)||d.vehicleIds.length>100||d.vehicleIds.some(x=>typeof x!=='string'||!/^[A-Za-z0-9_.:\-]{1,200}$/.test(x))||new Set(d.vehicleIds).size!==d.vehicleIds.length)throw Error('invalid-driver-vehicles');
  const l=d.licence;if(!l||typeof l!=='object'||Array.isArray(l)||typeof l.number!=='string'||l.number.length>200||typeof l.issueDate!=='string'||typeof l.expiryDate!=='string')throw Error('invalid-driver-licence');
  for(const k of ['issueDate','expiryDate'])if(l[k]&&(!/^\d{4}-\d{2}-\d{2}$/.test(l[k])||!validDate(l[k])))throw Error('invalid-driver-date');
  if(l.issueDate&&l.expiryDate&&l.issueDate>l.expiryDate)throw Error('inverted-driver-dates');
  if(typeof l.reminderEnabled!=='boolean'||!Array.isArray(l.reminderLeadDays)||l.reminderLeadDays.length>20||l.reminderLeadDays.some(n=>!Number.isInteger(n)||n<0||n>365))throw Error('invalid-driver-reminders');
  if(!Array.isArray(l.attachments)||l.attachments.length>100)throw Error('invalid-driver-attachments');
  for(const a of l.attachments)if(!a||typeof a.name!=='string'||a.name.length>500||typeof a.type!=='string'||!safeMedia(a.data,true)||!a.data.startsWith('data:'+a.type+';'))throw Error('unsafe-driver-attachment');
  const n=l.number.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/\s+/g,'').toLowerCase();
  if(n&&numbers.has(n))throw Error('duplicate-driver-licence');if(n)numbers.add(n);
  if(d.sourceDocumentId!=null){if(typeof d.sourceDocumentId!=='string'||!/^[A-Za-z0-9_.:\-]{1,200}$/.test(d.sourceDocumentId)||sources.has(d.sourceDocumentId))throw Error('duplicate-driver-source');sources.add(d.sourceDocumentId)}
 }
 return value;
}

function validateRow(name,row){if(!row||typeof row!=='object'||Array.isArray(row))throw Error('invalid-row-'+name);if(typeof row.id!=='string'||!row.id||row.id.length>200||! /^[A-Za-z0-9_.:\-]+$/.test(row.id))throw Error('invalid-id-'+name);if(!['settings','vehicles'].includes(name)&&(typeof row.vehicleId!=='string'||!row.vehicleId))throw Error('missing-vehicleId-'+name);for(let [k,v] of Object.entries(row)){if(numericKeys.has(k)&&v!==null&&v!==''&&v!==undefined){if(typeof v!=='number'&&typeof v!=='string'||!Number.isFinite(Number(v))||Number(v)<0)throw Error('invalid-number-'+name+'-'+k);if(['currentOdometer','odometer','reading','purchaseOdometer','nextDueOdometer'].includes(k)&&(!Number.isSafeInteger(Number(v))||Number(v)>9999999))throw Error('invalid-odometer-'+name)}if(/^(recordedAt|createdAt|updatedAt|issueDate|expiryDate|purchaseDate|nextDueDate)$/.test(k)&&v&&!validDate(v))throw Error('invalid-date-'+name+'-'+k);if(typeof v==='string'&&v.length>2000000&&!['photoData','receiptData'].includes(k))throw Error('oversize-text-'+name)}if(row.issueDate&&row.expiryDate&&row.issueDate>row.expiryDate)throw Error('inverted-document-dates');for(let k of ['photoData','receiptData'])if(row[k]&&!safeMedia(row[k]))throw Error('unsafe-media-'+name);if(row.attachments!==undefined){if(!Array.isArray(row.attachments)||row.attachments.length>100)throw Error('invalid-attachments');for(let a of row.attachments){if(!a||typeof a.name!=='string'||typeof a.type!=='string'||!safeMedia(a.data,true)||!a.data.startsWith('data:'+a.type+';'))throw Error('unsafe-attachment');if(a.name.length>500)throw Error('attachment-name-too-long')}}if(name==='settings'&&row.id==='driverProfilesV1')validateDrivers(row.value);if(name==='documents'){if(row.driverProfileId!==undefined&&(typeof row.driverProfileId!=='string'||!row.driverProfileId||row.reminderEnabled!==false))throw Error('invalid-document-driver-profile');if(row.reminderEnabled!==undefined&&typeof row.reminderEnabled!=='boolean')throw Error('invalid-document-reminder-enabled');if(row.reminderLeadDays!==undefined&&(!Array.isArray(row.reminderLeadDays)||row.reminderLeadDays.length>20||row.reminderLeadDays.some(n=>!Number.isInteger(n)||n<0||n>365)))throw Error('invalid-document-reminder-days')}if(name==='vehicles'&&row.year!=null&&(!Number.isInteger(Number(row.year))||Number(row.year)<1886||Number(row.year)>2100))throw Error('invalid-year');for(let k of ['make','model','trim','egyptResearchId','plateNumber','vin','engineNumber','engineCapacity','transmission','color','type','category','categoryType','notes','description','number','source','sourceRef','status','visitId','renewalGroupId','previousDocumentId','renewedBy'])if(row[k]!=null&&typeof row[k]!=='string')throw Error('invalid-text-'+k);if(name==='fuelEntries'){
 const extended=row.fuelType==='غاز طبيعي'?'m3':row.fuelType==='كهرباء'?'kWh':null;
 if(extended){
  const qty=Number(row.quantity),price=Number(row.pricePerUnit),total=Number(row.total);
  if(row.quantityUnit!==extended||row.liters!=null||row.pricePerLiter!=null||row.quantity==null||row.quantity===''||!Number.isFinite(qty)||qty<=0||row.pricePerUnit==null||row.pricePerUnit===''||!Number.isFinite(price)||price<0||row.total==null||row.total===''||!Number.isFinite(total)||total<0)throw Error('invalid-energy-quantity');
  if(Math.abs(qty*price-total)>.010001||(price===0)!==(total===0)||(total===0&&extended!=='kWh'))throw Error('invalid-energy-cost');
 }else if(!Number.isFinite(Number(row.liters))||Number(row.liters)<=0||row.quantityUnit!=null||row.quantity!=null||row.pricePerUnit!=null)throw Error('invalid-liters');
}if(name==='expenseEntries'&&(!Number.isFinite(Number(row.amount))||Number(row.amount)<=0))throw Error('invalid-amount');return row}
// Actual readings only: scheduled due odometers are not distance events.
function odometerPoints(sets,vehicleId){let points=[];for(let [name,rows] of Object.entries(sets)){if(['vehicles','settings'].includes(name))continue;for(let row of rows||[]){if(row.vehicleId!==vehicleId)continue;let value=name==='odometerReadings'?row.reading:row.odometer;if(value===null||value===undefined||value===''){if(name==='odometerReadings')throw Error('inconsistent-odometer');continue}value=Number(value);if(!Number.isSafeInteger(value)||value<0||value>9999999)throw Error('inconsistent-odometer');let stamp=row.recordedAt||row.createdAt,time=stamp?Date.parse(stamp):null;if(stamp&&(!validDate(stamp)||!Number.isFinite(time)))throw Error('inconsistent-odometer');points.push({time,value,id:row.id,store:name})}}return points}
function validateOdometerTimeline(vehicle,points){let current=Number(vehicle.currentOdometer);if(!Number.isSafeInteger(current)||current<0||current>9999999||points.some(p=>p.value>current))throw Error('inconsistent-odometer');let timed=points.filter(p=>p.time!==null).sort((a,b)=>a.time-b.time),previousMax=-Infinity,groupMax=-Infinity,lastTime=null;for(let p of timed){if(p.time!==lastTime){previousMax=Math.max(previousMax,groupMax);groupMax=-Infinity;lastTime=p.time}if(p.value<previousMax)throw Error('inconsistent-odometer');groupMax=Math.max(groupMax,p.value)}return current}
// Validate only references used by the existing financial and renewal model.
function validateBackupReferences(clean){
 const fuels=new Map(clean.fuelEntries.map(r=>[r.id,r])),maintenance=new Map(),docs=new Map(clean.documents.map(r=>[r.id,r]));
 for(let m of clean.maintenanceEntries){let key=m.visitId||m.id,rows=maintenance.get(key)||[];rows.push(m);maintenance.set(key,rows)}
 const financialRefs=new Set();
 for(let e of clean.expenseEntries){
  if(e.auto===true&&(!e.sourceRef||!['fuel','maintenance'].includes(e.source)))throw Error('invalid-source-reference');
  if(!e.sourceRef&&!['fuel','maintenance'].includes(e.source))continue;
  let targets=e.source==='fuel'?[fuels.get(e.sourceRef)].filter(Boolean):e.source==='maintenance'?(maintenance.get(e.sourceRef)||[]):[];
  if(!e.sourceRef||!targets.length||targets.some(r=>r.vehicleId!==e.vehicleId||(e.source==='maintenance'&&['planned','fulfilled'].includes(r.status))))throw Error('invalid-source-reference');
  // Linked fuel/maintenance expenses are generated from their source records. A valid
  // reference is not enough: reject backups whose derived financial facts were edited.
  let expectedAmount,expectedDate,expectedOdometer,expectedCategory=e.source==='fuel'?'وقود':'صيانة';
  if(e.source==='fuel'){
   let f=targets[0];expectedAmount=Number(f.total);expectedDate=f.recordedAt;expectedOdometer=Number(f.odometer);
  }else{
   expectedAmount=targets.reduce((sum,r)=>sum+Number(r.total||0),0);expectedDate=targets[0].recordedAt;expectedOdometer=Number(targets[0].odometer);
   if(targets.some(r=>r.recordedAt!==expectedDate||Number(r.odometer)!==expectedOdometer))throw Error('invalid-source-financial-data');
  }
  if(e.auto!==true||e.category!==expectedCategory||!Number.isFinite(expectedAmount)||Number(e.amount)!==expectedAmount||e.recordedAt!==expectedDate||Number(e.odometer)!==expectedOdometer)throw Error('invalid-source-financial-data');
  let key=e.source+':'+e.sourceRef;if(financialRefs.has(key))throw Error('duplicate-source-reference');financialRefs.add(key);
 }
 for(let d of clean.documents){
  for(let [key,reverse] of [['renewedBy','previousDocumentId'],['previousDocumentId','renewedBy']]){
   if(!d[key])continue;let target=docs.get(d[key]);
   if(!target||target.id===d.id||target.vehicleId!==d.vehicleId||target[reverse]!==d.id||(d.renewalGroupId&&target.renewalGroupId&&d.renewalGroupId!==target.renewalGroupId))throw Error('invalid-renewal-reference');
  }
  let seen=new Set(),next=d;while(next?.renewedBy){if(seen.has(next.id))throw Error('invalid-renewal-cycle');seen.add(next.id);next=docs.get(next.renewedBy)}
 }
 const cars=new Set(clean.vehicles.map(v=>v.id));for(let setting of clean.settings)if(setting.id==='activeVehicleId'&&setting.value&&!cars.has(setting.value))throw Error('invalid-active-vehicle-reference');
}
function validateBackup(x,stores,version){if(!x||typeof x!=='object'||Array.isArray(x))throw Error('missing-stores');if(x.format&&x.format!=='3al-tabloh-backup')throw Error('unsupported-format');if(x.schemaVersion!=null&&(!Number.isSafeInteger(x.schemaVersion)||x.schemaVersion<1))throw Error('invalid-schema');if(x.format&&x.version>=2&&x.schemaVersion==null)throw Error('missing-schema');if(Number(x.schemaVersion||0)>version)throw Error('newer-schema');let original=x.stores??x.data;if(!original||typeof original!=='object'||Array.isArray(original))throw Error('missing-stores');let source={...original},aliases={odometerEntries:'odometerReadings',fuel:'fuelEntries',maintenance:'maintenanceEntries',expenses:'expenseEntries'};for(let [a,b] of Object.entries(aliases))if(Object.hasOwn(source,a)&&!Object.hasOwn(source,b))source[b]=source[a];if(!Array.isArray(source.vehicles))throw Error('missing-vehicles');for(let name of stores)if(!Object.hasOwn(source,name))throw Error('missing-store-'+name);let clean={},count=0;for(let name of stores){let rows=source[name];if(!Array.isArray(rows))throw Error('invalid-store-'+name);count+=rows.length;if(count>100000)throw Error('too-many-records');let ids=new Set();clean[name]=rows.map((r,i)=>{let row={...r};if(!row.id)row.id='import-'+name+'-'+i;validateRow(name,row);if(ids.has(row.id))throw Error('duplicate-id-'+name);ids.add(row.id);return row})}let cars=new Set(clean.vehicles.map(v=>v.id));for(let name of stores.filter(n=>!['vehicles','settings'].includes(n)))for(let r of clean[name])if(!cars.has(r.vehicleId))throw Error('orphan-'+name);for(let v of clean.vehicles)validateOdometerTimeline(v,odometerPoints(clean,v.id));let docs=new Map(clean.documents.map(d=>[d.id,d])),groups=new Set();for(let d of clean.documents){if(d.previousDocumentId&&(!docs.has(d.previousDocumentId)||docs.get(d.previousDocumentId).vehicleId!==d.vehicleId))throw Error('invalid-renewal-link');if(isCurrentDocument(d)&&d.renewalGroupId){let g=d.vehicleId+':'+d.renewalGroupId;if(groups.has(g))throw Error('duplicate-current-document');groups.add(g)}}validateBackupReferences(clean);return clean}
function isCurrentDocument(d){return !d.superseded&&d.status!=='previous'&&!d.renewedBy}
function ledger(s){let entries=[],linked=new Map();for(let e of s.exp||[])if(['fuel','maintenance'].includes(e.source)&&e.sourceRef){let k=e.source+':'+e.sourceRef;if(!linked.has(k))linked.set(k,e)}for(let f of s.fuels||[])if(!linked.has('fuel:'+f.id))entries.push({kind:'fuel',amount:Number(f.total||0),date:f.recordedAt,id:f.id});let visits=new Map();for(let m of s.maint||[]){let k=m.visitId||m.id;if(linked.has('maintenance:'+k))continue;let x=visits.get(k)||{kind:'maintenance',amount:0,date:m.recordedAt,id:k};x.amount+=Number(m.total||0);visits.set(k,x)}entries.push(...visits.values());for(let e of s.exp||[]){let linkedKind=['fuel','maintenance'].includes(e.source);if(linkedKind&&e.sourceRef&&linked.get(e.source+':'+e.sourceRef)!==e)continue;entries.push({kind:linkedKind?e.source:'expenses',amount:Number(e.amount||0),date:e.recordedAt,id:e.id})}for(let [key,kind] of [['docs','documents'],['inc','incidents']])for(let r of s[key]||[])entries.push({kind,amount:Number(r.cost||0),date:r.recordedAt||r.createdAt||r.issueDate,id:r.id});return entries}
function finance(s,start=null,end=null){let entries=ledger(s).filter(x=>(!start||new Date(x.date)>=start)&&(!end||new Date(x.date)<=end)),out={fuel:0,maintenance:0,expenses:0,documents:0,incidents:0,total:0,entries};for(let e of entries){out[e.kind]+=e.amount;out.total+=e.amount}return out}
// Report only chronological intervals fully inside the selected window. Never
// infer the day of travel from a later odometer value or bridge a meter reset.
function recordedOdometerDistance(vehicleId,rows,start=null,end=new Date()){
 const missing={km:null,intervals:0,conflicts:0};
 if(typeof vehicleId!=='string'||!vehicleId||!Number.isFinite(+end)||(start!==null&&!Number.isFinite(+start))||(start!==null&&+start>+end))return missing;
 const byTime=new Map();
 for(const r of rows||[]){
  if(r?.vehicleId!==vehicleId||!validDate(r.recordedAt))continue;
  const at=Date.parse(r.recordedAt);
  if(at>+end||(start!==null&&at<+start))continue;
  const raw=r.reading;
  const n=typeof raw==='number'||typeof raw==='string'&&/^\d+$/.test(raw.trim())?Number(raw):NaN;
  const old=byTime.get(at),next=Number.isSafeInteger(n)&&n>=0&&n<=9999999?n:null;
  byTime.set(at,old===undefined?next:old===next?old:null);
 }
 let km=0,intervals=0,conflicts=0,previous=null;
 for(const [,reading] of [...byTime].sort((a,b)=>a[0]-b[0])){
  if(reading===null){conflicts++;previous=null;continue}
  if(previous!==null){
   if(reading>=previous){km+=reading-previous;intervals++}
   else conflicts++;
  }
  previous=reading;
 }
 return {km:intervals?km:null,intervals,conflicts};
}
// Purchases by energy source, not consumption. Same physical unit is not
// enough to combine petrol and diesel, and legacy unspecified fuel is not guessed.
function recordedEnergyPurchases(rows){
 const types=new Map([
  ['بنزين 80',['petrol','L']],['بنزين 92',['petrol','L']],['بنزين 95',['petrol','L']],
  ['سولار',['diesel','L']],['غاز طبيعي',['cng','m3']],['كهرباء',['electric','kWh']]
 ]);
 const totals=new Map();
 for(const r of Array.isArray(rows)?rows:[]){
  const type=types.get(r?.fuelType);if(!type)continue;
  const [family,unit]=type,raw=r.quantity??(unit==='L'?r.liters:null);
  if((typeof raw!=='number'&&typeof raw!=='string')||!String(raw).trim())continue;
  const q=Number(raw);if(!Number.isFinite(q)||q<=0)continue;
  const x=totals.get(family)||{family,unit,quantity:0};
  x.quantity+=q;totals.set(family,x);
 }
 return [...totals.values()].filter(x=>Number.isFinite(x.quantity)).sort((a,b)=>a.family.localeCompare(b.family));
}
function recordedVehicleReport(vehicleId,sets,start=null,end=new Date()){
 const keys=['fuels','maint','exp','docs','inc','odos'];
 const source=Object.fromEntries(keys.map(key=>[key,(Array.isArray(sets?.[key])?sets[key]:[]).filter(r=>typeof vehicleId==='string'&&vehicleId&&r?.vehicleId===vehicleId)]));
 source.maint=source.maint.filter(r=>!['planned','fulfilled','generated','smart'].includes(r.status));
 // Exclude linked payment placeholders for non-performed maintenance, without
 // dropping old payments whose source record is genuinely absent.
 const excluded=new Set((Array.isArray(sets?.maint)?sets.maint:[]).filter(
  r=>r?.vehicleId===vehicleId&&['planned','fulfilled','generated','smart'].includes(r.status)
 ).map(r=>r.visitId||r.id));
 const performed=new Set(source.maint.map(r=>r.visitId||r.id));
 source.exp=source.exp.filter(r=>!(r.source==='maintenance'&&r.sourceRef&&excluded.has(r.sourceRef)&&!performed.has(r.sourceRef)));
 const inside=stamp=>{
  if(!validDate(stamp)||!Number.isFinite(+end)||(start!==null&&!Number.isFinite(+start)))return false;
  const at=Date.parse(stamp);return at<=+end&&(start===null||at>=+start);
 };
 const rows=Object.fromEntries(keys.map(key=>[key,source[key].filter(r=>inside(r.recordedAt||r.createdAt||r.issueDate))]));
 const entries=ledger(source).filter(r=>inside(r.date));
 const finances={fuel:0,maintenance:0,expenses:0,documents:0,incidents:0,total:0,entries:[],invalidCosts:0};
 for(const r of entries){
  if(!Number.isFinite(r.amount)||r.amount<0){finances.invalidCosts++;continue}
  finances[r.kind]+=r.amount;finances.total+=r.amount;finances.entries.push(r);
 }
 return {rows,finances,distance:recordedOdometerDistance(vehicleId,source.odos,start,end)};
}
function intelligencePeriods(vehicle,sets,now=new Date()){
 const id=vehicle?.id,today=new Date(now);if(typeof id!=='string'||!id||!Number.isFinite(today.getTime()))return null;
 today.setHours(0,0,0,0);
 const shift=(base,n)=>{const d=new Date(base);d.setDate(d.getDate()+n);return d};
 const middle=shift(today,-30),begin=shift(today,-60);
 const scoped={};for(const key of ['fuels','maint','exp','docs','inc','odos'])scoped[key]=(Array.isArray(sets?.[key])?sets[key]:[]).filter(x=>x?.vehicleId===id);
 // Planned/fulfilled placeholders are not paid maintenance records.
 scoped.maint=scoped.maint.filter(x=>!['planned','fulfilled','generated'].includes(x.status));
 const validNumber=(x,min=0)=>x!==null&&x!==undefined&&x!==''&&['number','string'].includes(typeof x)&&Number.isFinite(Number(x))&&Number(x)>=min?Number(x):null;
 const stamp=x=>typeof x==='string'&&validDate(x)?Date.parse(x):NaN;
 function segment(from,to){
  const inside=x=>{const t=stamp(x);return Number.isFinite(t)&&t>=+from&&t<+to};
  const entries=ledger(scoped).filter(e=>inside(e.date));
  const paid=entries.filter(e=>Number.isFinite(e.amount)&&e.amount>=0);
  const totals={fuel:0,maintenance:0,total:0};
  for(const e of paid){totals.total+=e.amount;if(e.kind==='fuel'||e.kind==='maintenance')totals[e.kind]+=e.amount}
  const rows=scoped.fuels.filter(r=>inside(r.recordedAt));
  const seen=new Set();let invalid=false;
  const readings=[];
  for(const r of rows){
   const unit=r.fuelType==='غاز طبيعي'?'m3':r.fuelType==='كهرباء'?'kWh':'L';
   const qty=validNumber(unit==='L'?r.liters:r.quantity),odo=validNumber(r.odometer),at=stamp(r.recordedAt);
   if(typeof r.id!=='string'||!r.id||seen.has(r.id)||typeof r.fuelType!=='string'||!r.fuelType||qty===null||qty<=0||odo===null||!Number.isSafeInteger(odo)||odo>9999999){invalid=true;continue}
   seen.add(r.id);readings.push({at,odo,qty,unit,type:r.fuelType,full:r.isFull===true});
  }
  readings.sort((a,b)=>a.at-b.at||a.odo-b.odo);
  let energy=null;
  if(!invalid&&readings.length>=2&&readings.every((r,i)=>r.type===readings[0].type&&r.unit!=='kWh'&&(!i||r.odo>readings[i-1].odo&&r.at>readings[i-1].at))){
   const first=readings.findIndex(r=>r.full),last=readings.findLastIndex(r=>r.full);
   if(first>=0&&last>first){
    const km=readings[last].odo-readings[first].odo;
    const quantity=readings.slice(first+1,last+1).reduce((n,r)=>n+r.qty,0);
    const cycles=readings.slice(first+1,last+1).filter(r=>r.full).length;
    if(km>0&&quantity>0&&Number.isFinite(quantity/km*100))energy={unit:readings[first].unit,type:readings[first].type,per100:quantity/km*100,km,cycles};
   }
  }
  return {entries:paid.length,invalidCosts:entries.length-paid.length,totals,refuels:rows.length,energy};
 }
 const previous=segment(begin,middle),recent=segment(middle,today);
 const comparable=previous.energy&&recent.energy&&previous.energy.type===recent.energy.type&&previous.energy.unit===recent.energy.unit;
 const costChange=previous.entries&&recent.entries&&!previous.invalidCosts&&!recent.invalidCosts?recent.totals.total-previous.totals.total:null;
 return {recent,previous,costChange,consumptionChange:comparable?recent.energy.per100-previous.energy.per100:null};
}
function maintenanceUsageEstimate(vehicle,odos,plans,now=Date.now()){
 const id=vehicle?.id,current=vehicle?.currentOdometer;
 if(typeof id!=='string'||!id||current==null||current===''||!Number.isSafeInteger(Number(current))||Number(current)<0||!Number.isFinite(now))return null;
 const input=(Array.isArray(odos)?odos:[]).filter(x=>x?.vehicleId===id&&typeof x.recordedAt==='string'&&validDate(x.recordedAt)).map(x=>({at:Date.parse(x.recordedAt),km:x.reading==null||x.reading===''?NaN:Number(x.reading)})).filter(x=>x.at>=now-90*86400000&&x.at<=now).sort((a,b)=>a.at-b.at||a.km-b.km);
 const rows=[];for(const row of input){const previous=rows.at(-1);if(previous?.at===row.at){if(previous.km!==row.km)return null;continue}rows.push(row)}
 if(rows.length<3||rows.some((r,i)=>!Number.isSafeInteger(r.km)||r.km<0||r.km>9999999||i>0&&r.km<rows[i-1].km))return null;
 const first=rows[0],last=rows.at(-1),days=(last.at-first.at)/86400000,km=last.km-first.km;
 if(days<14||now-last.at>14*86400000||last.km!==Number(current)||km<=0)return null;
 const rate=km/days;
 const due=(Array.isArray(plans)?plans:[]).filter(x=>x?.vehicleId===id&&x.status==='planned'&&x.nextDueOdometer!=null&&x.nextDueOdometer!==''&&Number.isSafeInteger(Number(x.nextDueOdometer))&&Number(x.nextDueOdometer)>Number(current)).map(x=>Number(x.nextDueOdometer)-Number(current)).sort((a,b)=>a-b)[0];
 return {kmPerDay:rate,sampleDays:days,remainingKm:due??null,estimatedDays:due===undefined?null:Math.ceil(due/rate)};
}
function maintenanceScheduleOutlook(vehicle,plans,usage,today){
 if(typeof vehicle?.id!=='string'||!vehicle.id||typeof today!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(today)||!validDate(today))return null;
 const current=vehicle.currentOdometer==null||vehicle.currentOdometer===''?null:Number(vehicle.currentOdometer);
 const kmKnown=Number.isSafeInteger(current)&&current>=0&&current<=9999999;
 const pace=Number.isFinite(usage?.kmPerDay)&&usage.kmPerDay>0?usage.kmPerDay:null;
 const seen=new Set();let due=0,within30=0,unknown=0,planned=0,nearestDays=null,unestimatedDistance=0;
 for(const row of Array.isArray(plans)?plans:[]){
  if(row?.vehicleId!==vehicle.id||row.status!=='planned'||typeof row.id!=='string'||!row.id||seen.has(row.id))continue;
  seen.add(row.id);planned++;
  const target=row.nextDueOdometer==null||row.nextDueOdometer===''?null:Number(row.nextDueOdometer);
  const hasTarget=Number.isSafeInteger(target)&&target>0&&target<=9999999;
  const remaining=kmKnown&&hasTarget?target-current:null;
  const days=typeof row.nextDueDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(row.nextDueDate)?calendarDays(row.nextDueDate,today):null;
  const estimated=remaining===null?null:remaining<=0?0:pace?Math.ceil(remaining/pace):null;
  if(hasTarget&&estimated===null)unestimatedDistance++;
  const candidates=[days,estimated].filter(Number.isFinite);
  if(!candidates.length){unknown++;continue}
  const earliest=Math.min(...candidates);
  nearestDays=nearestDays===null?Math.max(0,earliest):Math.min(nearestDays,Math.max(0,earliest));
  if(earliest<=0)due++;else if(earliest<=30)within30++;
 }
 return {planned,due,within30,unknown,unestimatedDistance,nearestDays};
}
// Generated suggestions are a separate read-only view, never counted as paid/manual services.
function smartMaintenanceOutlook(vehicle,suggestions,usage,today){
 if(!Array.isArray(suggestions))return null;
 const seen=new Set(),calibrated=[];let needsCalibration=0;
 for(const row of suggestions){
  if(row?.vehicleId!==vehicle?.id||row.status!=='smart'||row.estimated!==true||typeof row.id!=='string'||!/^smart:[a-zA-Z0-9_-]+$/.test(row.id)||seen.has(row.id))continue;
  seen.add(row.id);
  if(row.needsCalibration!==false){needsCalibration++;continue}
  calibrated.push({...row,status:'planned'});
 }
 const result=maintenanceScheduleOutlook(vehicle,calibrated,usage,today);
 return result?{...result,suggestions:seen.size,needsCalibration}:null;
}
function periodStart(period){let d=new Date();return period==='month'?new Date(d.getFullYear(),d.getMonth(),1):period==='3m'?new Date(d.getFullYear(),d.getMonth()-2,1):period==='year'?new Date(d.getFullYear(),0,1):null}
function bytes64(a){let s='';for(let b of new Uint8Array(a))s+=String.fromCharCode(b);return btoa(s)}
function from64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function cryptKey(password,salt,iterations){let key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function encryptBackup(data,password){if(password.length<8)throw Error('password-short');let salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iterations=250000,key=await cryptKey(password,salt,iterations),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(data)));return {format:'3al-tabloh-encrypted',version:1,kdf:'PBKDF2-SHA256',iterations,salt:bytes64(salt),iv:bytes64(iv),ciphertext:bytes64(cipher)}}
async function decryptBackup(data,password){if(data.version!==1||data.kdf!=='PBKDF2-SHA256'||data.iterations!==250000||typeof data.ciphertext!=='string'||data.ciphertext.length>150000000)throw Error('invalid-encryption-format');let salt=from64(data.salt),iv=from64(data.iv);if(salt.length!==16||iv.length!==12)throw Error('invalid-encryption-format');let key=await cryptKey(password,salt,data.iterations),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,from64(data.ciphertext));return JSON.parse(new TextDecoder().decode(plain))}
globalThis.TablohCore=Object.freeze({validateDrivers,validDate,calendarDays,safeMedia,validateRow,validateBackup,odometerPoints,validateOdometerTimeline,isCurrentDocument,ledger,finance,recordedEnergyPurchases,recordedVehicleReport,recordedOdometerDistance,intelligencePeriods,maintenanceUsageEstimate,maintenanceScheduleOutlook,smartMaintenanceOutlook,periodStart,encryptBackup,decryptBackup});})();
