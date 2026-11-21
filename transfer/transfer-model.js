/* Source-bounded, read-only transfer preview. Never accesses browser storage. */
(function(root){'use strict';
 const STORES=Object.freeze(['vehicles','odometerReadings','fuelEntries','maintenanceEntries','expenseEntries','documents','incidents','settings']);
 const SCHEMA_VERSION=6;
 const COUNTS=Object.freeze({vehicles:['سيارات','Cars'],odometerReadings:['قراءات العداد','Odometer readings'],fuelEntries:['سجلات الوقود','Fuel entries'],maintenanceEntries:['الصيانة','Maintenance'],expenseEntries:['المصروفات','Expenses'],documents:['المستندات','Documents'],incidents:['الحوادث','Incidents']});
 function inspect(payload,validator){
  if(!validator||typeof validator.validateBackup!=='function')throw Error('backup-validation-unavailable');
  const clean=validator.validateBackup(payload,STORES,SCHEMA_VERSION);
  if(!clean||typeof clean!=='object')throw Error('invalid-backup');
  const counts=Object.fromEntries(STORES.map(key=>[key,clean[key].length]));
  const records=STORES.filter(key=>key!=='settings').reduce((n,key)=>n+counts[key],0);
  return Object.freeze({vehicleCount:counts.vehicles,records,counts:Object.freeze(counts),labels:COUNTS,schemaVersion:SCHEMA_VERSION});
 }
 const api=Object.freeze({STORES,SCHEMA_VERSION,inspect});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.TablohTransferPreview=api;
})(typeof globalThis!=='undefined'?globalThis:this);