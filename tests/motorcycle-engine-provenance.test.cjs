'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const catalog=require('../assets/motorcycle-catalog.js');
test('Manufacturer engine references match catalog without asserting Egyptian variant',()=>{
 for(const [id,cc] of Object.entries({'kawasaki--ninja-650':649,'kawasaki--z650':649,'kawasaki--ninja-1000sx':1043})){
  const row=catalog.byId(id),source=catalog.engineSources[id];
  assert.equal(row.engine_cc,cc);assert.equal(source.engine_cc,cc);assert.ok(row.listed_model_years.includes(source.model_year));assert.equal(source.egypt_variant_verified,false);assert.equal(source.source_type,'manufacturer_specification');assert.match(source.source_url,/^https:\/\/www\.kawasaki[.-]/);
 }
});
