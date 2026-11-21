'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const batch = require('../data/maintenance-research/egypt-official-batch03.json');
const old = require('../data/maintenance-research/source-index-v1.json');
const prev = require('../data/maintenance-research/egypt-official-batch02.json');
test('five unique official Egypt research targets, no unsupported intervals', () => {
 assert.equal(batch.vehicles.length,5);
 assert.equal(new Set(batch.vehicles.map(v=>v.id)).size,5);
 assert.equal(batch.new_approved_periodic_rules,0);
 assert.equal(batch.automatic_reminders_enabled,false);
 for(const v of batch.vehicles){
  assert.equal(v.market,'EG');
  assert.equal(v.maintenance.status,'pending');
  assert.equal(v.maintenance.normal_rules.length,0);
  assert.equal(v.maintenance.severe_rules.length,0);
  assert.ok(v.source_urls.length);
  for(const u of v.source_urls) assert.match(u,/^https:\/\/(?:www\.)?(?:toyota\.com\.eg|chevroletarabia\.com|renault\.com\.eg)\//);
 }
});
test('research targets do not duplicate existing make/model targets',()=>{
 const existing=[...old.sources,...prev.documents].map(x=>[x.make.toLowerCase(),x.model.toLowerCase()]);
 for(const v of batch.vehicles){
  assert.equal(existing.some(([make,model])=>make===v.make.toLowerCase()&&model===v.model.toLowerCase()),false);
 }
});
test('do not mistake brochures, service policy, or old manual for model-specific replacement schedule',()=>{
 const corolla=batch.vehicles.find(x=>x.make==='Toyota');
 assert.equal(corolla.maintenance.first_service.operation,'inspect');
 assert.equal(corolla.maintenance.first_service.model_specific,false);
 const optra=batch.vehicles.find(x=>x.model==='Optra');
 assert.equal(optra.owner_manual.status,'official_pdf_link_verified');
 assert.equal(optra.model_year,null);
 const aveo=batch.vehicles.find(x=>x.model==='Aveo');
 assert.equal(aveo.owner_manual.status,'pending');
});
