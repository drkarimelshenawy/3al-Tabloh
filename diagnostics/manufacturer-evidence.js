/* Evidence gate for manufacturer-specific DTC previews. No diagnosis or ECU access. */
(function(root) {
'use strict';
const allowedLicenses = new Set(['public-domain','cc0','cc-by-4.0','licensed-first-party']);
function safeUrl(value) {
  if (typeof value !== 'string') return false;
  try { const u = new URL(value); return u.protocol === 'https:' && Boolean(u.hostname) && !u.username && !u.password; }
  catch { return false; }
}
function validate(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return { approved:false, reasons:['invalid-record'] };
  const reasons = [];
  if (typeof record.code !== 'string' || !/^[PBCU][0-3][0-9A-F]{3}$/.test(record.code)) reasons.push('invalid-code');
  for (const field of ['manufacturer','model','ecu','description','sourceTitle']) {
    if (typeof record[field] !== 'string' || !record[field].trim() || record[field].length > 240) reasons.push('missing-'+field);
  }
  if (!Number.isInteger(record.yearFrom) || !Number.isInteger(record.yearTo) || record.yearFrom < 1950 || record.yearTo > 2100 || record.yearFrom > record.yearTo) reasons.push('invalid-years');
  if (!safeUrl(record.sourceUrl)) reasons.push('invalid-source');
  if (!allowedLicenses.has(record.license)) reasons.push('unverified-license');
  if (record.verified !== true || !/^\\d{4}-\\d{2}-\\d{2}$/.test(record.verifiedAt || '') || !Number.isFinite(Date.parse(record.verifiedAt)) || new Date(record.verifiedAt).toISOString().slice(0,10) !== record.verifiedAt || Date.parse(record.verifiedAt) > Date.now()) reasons.push('unverified-evidence');
  return { approved: reasons.length === 0, reasons };
}
function approvedRecords(records) {
  if (!Array.isArray(records)) throw new TypeError('Expected records array');
  return records.filter(r => validate(r).approved).map(r => Object.freeze({
    code:r.code,manufacturer:r.manufacturer,model:r.model,ecu:r.ecu,
    yearFrom:r.yearFrom,yearTo:r.yearTo,description:r.description,
    sourceTitle:r.sourceTitle,sourceUrl:r.sourceUrl,license:r.license,verifiedAt:r.verifiedAt,
    disclaimer:'Reference only; not a vehicle diagnosis.'
  }));
}
const api=Object.freeze({validate,approvedRecords});
if (typeof module !== 'undefined' && module.exports) module.exports=api;
else root.AlTablohManufacturerEvidence=api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
