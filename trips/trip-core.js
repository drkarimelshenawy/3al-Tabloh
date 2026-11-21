/* Trip journal domain logic. Fresh, conservative port of concepts observed in
 * archived Tabloh trip models; it does not contain native tracking logic. */
(function (root) {
  'use strict';
  const MAX_TRIPS = 1000;
  const PURPOSES = Object.freeze(['personal','work','other']);
  const safeText = (value, max) => String(value ?? '').trim().slice(0,max);
  const validNumber = (value, upper, allowZero = true) =>
    typeof value === 'number' && Number.isFinite(value) && value >= (allowZero?0:Number.EPSILON) && value <= upper;
  const validOdo = v => Number.isSafeInteger(v) && v >= 0 && v <= 9999999;
  const validDate = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    !Number.isNaN(Date.parse(day)) && new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day;
  const amount = value => {
    const result = Number(value);
    if (!validNumber(result,100000000)) throw Error('invalid-cost');
    return Math.round((result+Number.EPSILON)*100)/100;
  };
  // Form inputs arrive as decimal strings; imported journals must never coerce booleans,
  // whitespace-only values or hexadecimal strings into legitimate odometer readings.
  const optionalNumber = value => {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number') return value;
    if (typeof value !== 'string' || !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim())) return NaN;
    return Number(value.trim());
  };
  const optionalOdo = optionalNumber;
  const optionalDistance = optionalNumber;
  function validate(raw){
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('invalid-trip');
    if (!validDate(raw.date)) throw Error('invalid-date');
    if (!PURPOSES.includes(raw.purpose)) throw Error('invalid-purpose');
    const from=safeText(raw.from,100), to=safeText(raw.to,100), notes=safeText(raw.notes,400);
    if (!from || !to || String(raw.from??'').length>100 || String(raw.to??'').length>100 || String(raw.notes??'').length>400) throw Error('invalid-place');
    const startOdo=optionalOdo(raw.startOdo),endOdo=optionalOdo(raw.endOdo);
    const hasStart=startOdo!==null,hasEnd=endOdo!==null;
    if (hasStart!==hasEnd) throw Error('partial-odometer');
    if (hasStart && (!validOdo(startOdo)||!validOdo(endOdo)||endOdo<=startOdo)) throw Error('invalid-odometer');
    const manualDistance=optionalDistance(raw.manualDistanceKm);
    if (hasStart && manualDistance!==null) throw Error('conflicting-distance');
    if(manualDistance!==null && (!validNumber(manualDistance,100000,false)||manualDistance<=0))throw Error('invalid-distance');
    const parkingCost=amount(raw.parkingCost??0),tollCost=amount(raw.tollCost??0);
    const id=safeText(raw.id,96),vehicleId=safeText(raw.vehicleId,96);
    if(!id||!vehicleId||String(raw.id).length>96||String(raw.vehicleId).length>96)throw Error('invalid-id');
    return Object.freeze({id,vehicleId,date:raw.date,from,to,purpose:raw.purpose,notes,
      startOdo,endOdo,manualDistanceKm:manualDistance===null?null:Math.round(manualDistance*100)/100,
      parkingCost,tollCost,source:'manual',createdAt:safeText(raw.createdAt,36),updatedAt:safeText(raw.updatedAt,36)});
  }
  function distance(row){
    if(row.startOdo!==null&&row.endOdo!==null)return{km:row.endOdo-row.startOdo,quality:'odometer'};
    if(row.manualDistanceKm!==null)return{km:row.manualDistanceKm,quality:'estimated'};
    return{km:null,quality:'unknown'};
  }
  function validateJournal(value,vehicleId){
    if(value===null||value===undefined)return{revision:0,entries:[],invalidCount:0};
    if(typeof value!=='object'||Array.isArray(value)||!Array.isArray(value.entries)||value.version!==1||!Number.isSafeInteger(value.revision)||value.revision<0)return{revision:0,entries:[],invalidCount:1};
    const rows=value.entries,ids=new Set(),entries=[];let invalidCount=Math.max(0,rows.length-MAX_TRIPS);
    for(const row of rows.slice(0,MAX_TRIPS)){
      try{const checked=validate(row);if(checked.vehicleId!==vehicleId||ids.has(checked.id)){invalidCount++;continue}ids.add(checked.id);entries.push(checked)}catch{invalidCount++/* Quarantine corrupt imported rows; block writes until repaired. */}
    }
    return{revision:Number.isSafeInteger(value.revision)&&value.revision>=0?value.revision:0,entries,invalidCount};
  }
  function nextJournal(current,action,vehicleId){
    const j=validateJournal(current,vehicleId),rows=[...j.entries];
    if(j.invalidCount>0)throw Error('journal-corrupt');
    // Never persist a revision that JavaScript cannot represent exactly.
    if(j.revision>=Number.MAX_SAFE_INTEGER)throw Error('journal-revision-exhausted');
    if(action?.type==='delete'){
      const index=rows.findIndex(x=>x.id===action.id);
      if(index<0)throw Error('trip-not-found');rows.splice(index,1);
    }else if(action?.type==='upsert'){
      const row=validate(action.row);if(row.vehicleId!==vehicleId)throw Error('vehicle-mismatch');
      const index=rows.findIndex(x=>x.id===row.id);
      if(index===-1){if(rows.length>=MAX_TRIPS)throw Error('trip-limit');rows.push(row)}
      else rows[index]=Object.freeze({...row,createdAt:rows[index].createdAt||row.createdAt});
    }else throw Error('invalid-action');
    return{version:1,revision:j.revision+1,entries:rows};
  }
  function summary(rows){
    const result={count:0,confirmedKm:0,estimatedKm:0,unknownCount:0,parkingCost:0,tollCost:0};
    for(const row of rows){const m=distance(row);result.count++;if(m.quality==='odometer')result.confirmedKm+=m.km;
      else if(m.quality==='estimated')result.estimatedKm+=m.km;else result.unknownCount++;
      result.parkingCost+=row.parkingCost;result.tollCost+=row.tollCost;}
    for(const key of ['confirmedKm','estimatedKm','parkingCost','tollCost'])result[key]=Math.round(result[key]*100)/100;
    return result;
  }

  // Pure read-only projection. Never merge user estimates into odometer distance.
  function reportData(rows,filter='all',vehicleId=null){
    if(!Array.isArray(rows))throw Error('invalid-report-rows');
    if(filter!=='all'&&!PURPOSES.includes(filter))throw Error('invalid-report-filter');
    const checked=rows.map(validate);
    if(vehicleId!==null&&checked.some(row=>row.vehicleId!==vehicleId))throw Error('vehicle-mismatch');
    const selected=checked.filter(row=>filter==='all'||row.purpose===filter)
      .sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt));
    return Object.freeze({rows:Object.freeze(selected),stats:Object.freeze(summary(selected))});
  }
  const safeCell = x => {let s=String(x??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  function toCSV(rows){
    const headers=['Date','From','To','Purpose','Start odometer (km)','End odometer (km)','User estimated km','Parking cost','Toll cost','Notes'];
    return [headers.map(safeCell).join(','),...rows.map(row=>[
      row.date,row.from,row.to,row.purpose,row.startOdo??'',row.endOdo??'',row.manualDistanceKm??'',row.parkingCost,row.tollCost,row.notes
    ].map(safeCell).join(','))].join('\r\n')+'\r\n';
  }
  const api=Object.freeze({MAX_TRIPS,PURPOSES,validate,validDate,distance,validateJournal,nextJournal,summary,reportData,toCSV});
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.TablohTripsCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);