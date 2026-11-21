const test = require('node:test');
const assert = require('node:assert/strict');
const {validate,approvedRecords} = require('../diagnostics/manufacturer-evidence.js');
const good = {code:'P1234',manufacturer:'Example Motors',model:'Example',ecu:'Engine ECU',description:'Verified example only',sourceTitle:'Example source',sourceUrl:'https://example.org/reference',license:'cc-by-4.0',yearFrom:2020,yearTo:2024,verified:true,verifiedAt:'2026-11-20'};
test('fully attributed records can be previewed, not diagnosed',()=>{assert.equal(validate(good).approved,true);assert.equal(approvedRecords([good])[0].disclaimer,'Reference only; not a vehicle diagnosis.');});
test('archive records without provenance are hidden',()=>assert.deepEqual(approvedRecords([{code:'P1234',description:'guess'}]),[]));
test('license, manufacturer scope, year and source required',()=>{for(const change of [{license:'unknown'},{model:''},{yearTo:2019},{sourceUrl:'javascript:alert(1)'},{verified:false},{verifiedAt:'2099-01-01'}]) assert.equal(validate({...good,...change}).approved,false);});
test('reject malformed code and prototype-like input',()=>{assert.equal(validate({...good,code:'P12<script>'}).approved,false);assert.equal(validate(null).approved,false);assert.throws(()=>approvedRecords({}));});
