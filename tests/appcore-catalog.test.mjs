import {test} from 'node:test';import assert from 'node:assert/strict';import {decodeCatalog} from '../assets/appcore-catalog.mjs';
const f={active:{booleanValue:true},title:{stringValue:'Test'},body:{stringValue:'Public'},revision:{integerValue:'1'}};
test('content',()=>assert.equal(decodeCatalog(f,'content').body,'Public'));
test('revoked',()=>assert.equal(decodeCatalog({...f,active:{booleanValue:false}},'content'),null));
test('invalid revision',()=>assert.throws(()=>decodeCatalog({...f,revision:{integerValue:'0'}},'content')));
test('invalid database',()=>assert.throws(()=>decodeCatalog(f,'database')));
