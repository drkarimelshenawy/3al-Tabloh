'use strict';
// Research-only, deterministic priority queue: no network, no app imports, no approval.
const fs = require('node:fs');
const path = require('node:path');

function buildQueue(roster, gates) {
 if (!Array.isArray(roster?.records) || !Array.isArray(gates?.rows)) throw Error("invalid-source-shape");
 const gateById = new Map();
 for (const gate of gates.rows) {
  if (!gate || !gate.record_id || gateById.has(gate.record_id)) throw Error("invalid-or-duplicate-gate");
  gateById.set(gate.record_id, gate);
 }
 const seen = new Set();
 const rows = roster.records.map(record => {
  if (!record?.id || seen.has(record.id)) throw Error("invalid-or-duplicate-roster-id");
  seen.add(record.id);
  if (record.approved_for_reminders !== false) throw Error("unsafe-roster-approval:" + record.id);
  if (![null, 2025, 2026].includes(record.model_year)) throw Error("invalid-model-year:" + record.id);
  const gate = gateById.get(record.id);
  const eligible = record.model_year === 2025 || record.model_year === 2026;
  if (eligible !== Boolean(gate)) throw Error("eligible-gate-mismatch:" + record.id);
  if (gate && (gate.MY !== record.model_year || gate.production_reminder_enabled !== false ||
      gate.engine_gearbox_year_fitment_verified !== false ||
      gate.schedule_exact_egypt_MY_variant_matched !== false)) {
   throw Error("unsafe-or-stale-approval-gate:" + record.id);
  }
  const outOfScope = record.model_year === null && /MY20(?:2[0-4]|2[7-9])_OUTSIDE_scope/i.test(record.model_year_status || "");
  const manual = Boolean(record.owner_manual_url);
  const schedule = Boolean(record.maintenance_schedule_url);
  let priority, phase, nextAction;
  if (outOfScope) { priority=8; phase="archive_out_of_scope"; nextAction="keep_archived_exclude_from_2025_2026_queue"; }
  else if (eligible && manual && schedule) { priority=1; phase="exact_fitment_review"; nextAction="check_both_documents_and_exact_egypt_powertrain_MY"; }
  else if (eligible && schedule) { priority=2; phase="find_owner_manual"; nextAction="find_actual_owner_manual_then_match_egypt_MY_powertrain"; }
  else if (eligible && manual) { priority=3; phase="find_schedule"; nextAction="find_official_periodic_schedule_then_match_egypt_MY_powertrain"; }
  else if (eligible) { priority=4; phase="find_both_documents"; nextAction="find_actual_owner_manual_and_egypt_service_schedule"; }
  else if (manual && schedule) { priority=5; phase="prove_model_year_first"; nextAction="prove_official_egypt_MY2025_2026_before_fitment"; }
  else if (manual || schedule) { priority=6; phase="prove_year_and_find_missing_document"; nextAction="prove_egypt_MY2025_2026_then_find_missing_document"; }
  else { priority=7; phase="prove_year_and_collect_documents"; nextAction="prove_egypt_MY2025_2026_then_collect_both_documents"; }
  return {
   id:record.id,make:record.make,model:record.model,model_year:record.model_year,
   model_year_status:record.model_year_status || null,
   in_2025_2026_proven_scope:eligible,
   official_egypt_listing_url:record.official_market_listing_url || null,
   year_evidence_url:record.year_evidence_url || null,
   owner_manual_or_portal_link:record.owner_manual_url || null,
   owner_link_raw_status:record.owner_manual_status || null,
   schedule_link:record.maintenance_schedule_url || null,
   schedule_link_raw_status:record.maintenance_schedule_status || null,
   exact_manual_variant_match:record.owner_manual_exact_egypt_match === true,
   exact_schedule_variant_match:record.maintenance_exact_egypt_match === true,
   priority,phase,next_action:nextAction,
   gate_priority:gate?.priority || null,
   gate_blocker_codes:gate?.blockers?.slice() || [],
   current_approved_for_reminders:false
  };
 });
 for (const id of gateById.keys()) if (!seen.has(id)) throw Error("orphan-eligibility-gate:" + id);
 rows.sort((a,b)=> a.priority-b.priority ||
  (a.gate_priority??99)-(b.gate_priority??99) ||
  (a.make < b.make?-1:a.make>b.make?1:0) ||
  (a.model < b.model?-1:a.model>b.model?1:0) ||
  (a.id < b.id?-1:a.id>b.id?1:0));
 const phases={};
 for (const r of rows) phases[r.phase]=(phases[r.phase]||0)+1;
 const summary={
  total_models:rows.length,
  verified_MY2025:rows.filter(r=>r.model_year===2025).length,
  verified_MY2026:rows.filter(r=>r.model_year===2026).length,
  year_unproven_or_out_of_scope:rows.filter(r=>r.model_year===null).length,
  explicitly_out_of_scope:rows.filter(r=>r.phase==="archive_out_of_scope").length,
  with_both_links:rows.filter(r=>r.owner_manual_or_portal_link && r.schedule_link).length,
  with_manual_or_portal_link:rows.filter(r=>r.owner_manual_or_portal_link).length,
  with_schedule_link:rows.filter(r=>r.schedule_link).length,
  approved_for_reminders:0,
  phases
 };
 return {schema:"egypt-maintenance-research-work-queue/1",project:"3al-Tabloh Web/PWA",
  model_year_scope:[2025,2026],
  source_roster:"data/maintenance-research/egypt-official-showroom-master-v2.json",
  source_eligibility_gates:"data/maintenance-research/egypt-eligible-approval-gates-v1.json",
  policy:"research_only; document links are not proof of a real owner manual, exact vehicle fitment, or approval; never import into consumer app",
  summary,rows};
}

function csvForQueue(queue) {
 const fields = ["priority","phase","make","model","model_year","id","next_action","official_egypt_listing_url","year_evidence_url","owner_manual_or_portal_link","schedule_link","gate_priority","gate_blocker_codes"];
 const cell = value => {
  let s=Array.isArray(value)?value.join("|"):value===null||value===undefined?"":String(value);
  if (/^[\s]*[=+\-@]/.test(s)) s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
 };
 return [fields.map(cell).join(","),...queue.rows.map(r=>fields.map(f=>cell(r[f])).join(","))].join("\n")+"\n";
}

function generate(base=path.resolve(__dirname, '..')) {
 const folder=path.join(base,'data','maintenance-research');
 const roster=JSON.parse(fs.readFileSync(path.join(folder,'egypt-official-showroom-master-v2.json'),'utf8'));
 const gates=JSON.parse(fs.readFileSync(path.join(folder,'egypt-eligible-approval-gates-v1.json'),'utf8'));
 return buildQueue(roster,gates);
}
function filesForQueue(q) {
 return {
  'egypt-maintenance-work-queue-v1.json':JSON.stringify(q,null,2)+'\n',
  'egypt-maintenance-work-queue-v1.csv':csvForQueue(q)
 };
}
if (require.main===module) {
 const folder=path.resolve(__dirname,'..','data','maintenance-research');
 const q=generate();const files=filesForQueue(q);
 const check=process.argv.includes('--check');
 for (const [name,contents] of Object.entries(files)) {
  const file=path.join(folder,name);
  if (check) {
   if (!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==contents) {
    console.error('STALE research queue: '+name+'; run node scripts/maintenance-research-work-queue.cjs');
    process.exitCode=1;
   }
  } else fs.writeFileSync(file,contents);
 }
 console.log(JSON.stringify({check,summary:q.summary},null,2));
}
module.exports={buildQueue,csvForQueue,generate,filesForQueue};
