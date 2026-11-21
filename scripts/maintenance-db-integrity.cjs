'use strict';
// Research-only integrity gate. No production import, writes, network, or user data.
const path = require('node:path');
const fs = require('node:fs');
const folder = path.join(__dirname, '..', 'data', 'maintenance-research');

function auditResearchDatabase(roster, scorecard, index) {
  const errors = [];
  const fail = (condition, message) => { if (!condition) errors.push(message); };
  const expectedScope = [2025, 2026];

  fail(roster?.schema && typeof roster.schema === 'string', 'roster-schema');
  fail(Array.isArray(roster?.records), 'roster-records-missing');
  fail(Array.isArray(scorecard?.brand_breakdown), 'scorecard-brands-missing');
  fail(Array.isArray(index?.rules) && Array.isArray(index?.sources), 'rule-index-missing');
  if (!Array.isArray(roster?.records) || !Array.isArray(scorecard?.brand_breakdown) ||
      !Array.isArray(index?.rules) || !Array.isArray(index?.sources)) {
    return { ok: false, errors, stats: null };
  }
  fail(JSON.stringify(roster.scope_model_years) === JSON.stringify(expectedScope), 'roster-year-scope');
  fail(JSON.stringify(scorecard.scope_MY) === JSON.stringify(expectedScope), 'scorecard-year-scope');
  fail(JSON.stringify(index.scope_MY) === JSON.stringify(expectedScope), 'rules-year-scope');

  const byMake = new Map();
  const uniqueIds = new Set();
  const uniqueModelNames = new Set();
  let year2025 = 0, year2026 = 0, yearNull = 0, manuals = 0, schedules = 0, both = 0;
  let approvedVehicleSchedules = 0;

  for (const row of roster.records) {
    if (!row || typeof row !== 'object') { errors.push('invalid-roster-row'); continue; }
    const id = row.id, make = row.make, model = row.model;
    fail(typeof id === 'string' && id.length > 0, 'invalid-roster-id');
    fail(typeof make === 'string' && make.length > 0, 'invalid-roster-make:' + id);
    fail(typeof model === 'string' && model.length > 0, 'invalid-roster-model:' + id);
    if (uniqueIds.has(id)) errors.push('duplicate-id:' + id);
    uniqueIds.add(id);
    const identity = make + '\u0000' + model;
    if (uniqueModelNames.has(identity)) errors.push('duplicate-make-model:' + identity.replace('\u0000', '/'));
    uniqueModelNames.add(identity);
    if (row.model_year === 2025) year2025++;
    else if (row.model_year === 2026) year2026++;
    else if (row.model_year === null) yearNull++;
    else errors.push('out-of-scope-year:' + id);
    const manual = typeof row.owner_manual_url === 'string' && row.owner_manual_url.length > 0;
    const schedule = typeof row.maintenance_schedule_url === 'string' && row.maintenance_schedule_url.length > 0;
    if (manual) manuals++;
    if (schedule) schedules++;
    if (manual && schedule) both++;
    if (row.approved_for_reminders === true) { approvedVehicleSchedules++; errors.push('unverified-vehicle-approval:' + id); }
    const counts = byMake.get(make) || { names: 0, y25: 0, y26: 0, pending: 0, manual: 0, schedule: 0, approved: 0 };
    counts.names++;
    if (row.model_year === 2025) counts.y25++;
    else if (row.model_year === 2026) counts.y26++;
    else if (row.model_year === null) counts.pending++;
    if (manual) counts.manual++;
    if (schedule) counts.schedule++;
    byMake.set(make, counts);
    // The retired module must not return through research data, catalog exports, or backup metadata.
    fail(!/road-reports\s*\/|roadReportJournal:/.test(JSON.stringify(row)), 'retired-module-content:' + id);
  }
  const rs = roster.summary || {};
  const cs = scorecard.egypt_official_sources_survey || {};
  fail(rs.market_names_recorded === roster.records.length, 'roster-total');
  fail(rs.year_verified_2025 === year2025 && rs.year_verified_2026 === year2026 && rs.year_still_pending === yearNull, 'roster-year-subtotals');
  fail(rs.owner_manual_or_portal_links === manuals, 'roster-manual-links');
  fail(rs.maintenance_document_links_model_name_level === schedules, 'roster-schedule-links');
  fail(rs.official_2025_2026_exact_vehicle_schedules_approved === 0 && rs.reminders_enabled === 0, 'roster-unapproved-policy');
  fail(cs.model_names === roster.records.length && cs.distinct_brand_names === byMake.size, 'scorecard-topline');
  fail(cs.year_evidence?.MY2025 === year2025 && cs.year_evidence?.MY2026 === year2026 && cs.year_evidence?.pending === yearNull, 'scorecard-year-subtotals');
  const links = cs.document_link_status || {};
  fail(links.both_links === both &&
       links.owner_manual_or_portal_only === manuals - both &&
       links.schedule_link_only === schedules - both &&
       links.no_document_links === roster.records.length - manuals - schedules + both,
       'scorecard-document-buckets');
  fail(cs.production_ready_schedule_model_variants === 0 && cs.reminders_enabled === 0 &&
       cs.exact_owner_manual_engine_year_schedule_matched === 0 && approvedVehicleSchedules === 0,
       'scorecard-unapproved-policy');
  fail(scorecard.brand_breakdown.length === byMake.size, 'scorecard-brand-total');
  const seenMakes = new Set();
  for (const brand of scorecard.brand_breakdown) {
    if (!brand || typeof brand.make !== 'string') { errors.push('invalid-brand-row'); continue; }
    if (seenMakes.has(brand.make)) errors.push('duplicate-scorecard-brand:' + brand.make);
    seenMakes.add(brand.make);
    const count = byMake.get(brand.make);
    if (!count) { errors.push('scorecard-unknown-brand:' + brand.make); continue; }
    fail(brand.model_names === count.names, 'brand-model-count:' + brand.make);
    fail(brand.model_year_2025_proven === count.y25 && brand.model_year_2026_proven === count.y26 &&
         brand.year_pending === count.pending, 'brand-year-count:' + brand.make);
    fail(brand.manual_or_portal_linked === count.manual && brand.schedule_linked === count.schedule,
         'brand-doc-link-count:' + brand.make);
    fail(brand.exact_approved === count.approved, 'brand-approval-count:' + brand.make);
  }

  const uniqueRuleIds = new Set();
  const operations = { replace: 0, rotate: 0, inspect: 0, clean: 0 };
  const rulesBySource = new Map();
  for (const rule of index.rules) {
    if (!rule || typeof rule !== 'object') { errors.push('invalid-rule'); continue; }
    if (uniqueRuleIds.has(rule.id)) errors.push('duplicate-rule-id:' + rule.id);
    uniqueRuleIds.add(rule.id);
    fail(Object.hasOwn(operations, rule.operation), 'unsupported-operation:' + rule.id);
    if (Object.hasOwn(operations, rule.operation)) operations[rule.operation]++;
    fail(rule.approved_for_reminders === false && rule.release_channel === 'research_only_no_user_notifications',
         'unverified-rule-approval:' + rule.id);
    fail(rule.model_year_Egypt_fitment === 'NOT_APPROVED' &&
         rule.engine_transmission_fuel_condition_fitment === 'NOT_APPROVED',
         'unverified-rule-fitment:' + rule.id);
    fail(typeof rule.source_data_path === 'string' && rule.source_data_path.startsWith('data/maintenance-research/'),
         'unrecognized-rule-source:' + rule.id);
    rulesBySource.set(rule.source_data_path, (rulesBySource.get(rule.source_data_path) || 0) + 1);
    fail(!/road-reports\s*\/|roadReportJournal:/.test(JSON.stringify(rule)), 'retired-module-in-rules:' + rule.id);
  }
  const stats = index.summary || {};
  fail(stats.research_instructions === index.rules.length && stats.unique_research_ids === uniqueRuleIds.size,
       'rule-index-totals');
  fail(stats.original_source_files === index.sources.length, 'rule-source-totals');
  fail(stats.approved_for_reminders === 0, 'rule-index-approval');
  for (const [operation, count] of Object.entries(operations)) {
    fail(stats.operation_type_counts?.[operation] === count, 'rule-operation:' + operation);
  }
  const sourceSet = new Set();
  for (const source of index.sources) {
    if (!source || typeof source.path !== 'string') { errors.push('invalid-source-row'); continue; }
    if (sourceSet.has(source.path)) errors.push('duplicate-source-path:' + source.path);
    sourceSet.add(source.path);
    fail(rulesBySource.get(source.path) === source.count, 'rule-source-count:' + source.path);
  }
  for (const source of rulesBySource.keys()) {
    fail(sourceSet.has(source), 'unindexed-rule-source:' + source);
  }
  return {
    ok: errors.length === 0,
    errors,
    stats: { brands: byMake.size, models: roster.records.length,
      year2025, year2026, yearUnverifiedOrOutOfScope: yearNull,
      manuals, schedules, bothDocumentTypes: both, approvedVehicleSchedules,
      researchRules: index.rules.length, researchRuleSourceFiles: index.sources.length, operations }
  };
}

function auditCurrentFiles() {
  const read = name => JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8'));
  return auditResearchDatabase(
    read('egypt-official-showroom-master-v2.json'),
    read('egypt-market-coverage-scorecard-v1.json'),
    read('egypt-maintenance-rule-index-v1.json')
  );
}

if (require.main === module) {
  const result = auditCurrentFiles();
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  if (!result.ok) process.exitCode = 1;
}
module.exports = { auditResearchDatabase, auditCurrentFiles };
