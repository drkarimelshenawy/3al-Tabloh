import test from 'node:test';import assert from 'node:assert/strict';import {decodeCatalog} from '../assets/appcore-catalog.mjs';
const record=body=>({active:{booleanValue:true},title:{stringValue:'test'},body:{stringValue:JSON.stringify(body)},revision:{integerValue:'1'}});
test('catalog rejects unlabelled maintenance provenance',()=>assert.throws(()=>decodeCatalog(record({type:'maintenance',source:'manual'}),'database')));
test('estimated maintenance retains explicit status',()=>assert.equal(JSON.parse(decodeCatalog(record({type:'maintenance',source:'generic',verification:'estimated'}),'database').body).verification,'estimated'));
test('inactive catalog is not delivered',()=>assert.equal(decodeCatalog({active:{booleanValue:false}},'database'),null));
