import {test} from 'node:test';import assert from 'node:assert/strict';import {decodeCatalog} from '../assets/appcore-catalog.mjs';
const f={active:{booleanValue:true},title:{stringValue:'Public'},body:{stringValue:'Text'},revision:{integerValue:'1'}};
test('reject noncanonical revision',()=>{for(const v of ['1e2',' 1','01',true,1])assert.throws(()=>decodeCatalog({...f,revision:{integerValue:v}},'content'))});
test('reject blank title',()=>assert.throws(()=>decodeCatalog({...f,title:{stringValue:'   '}},'content')));
test('valid catalog remains readable',()=>assert.equal(decodeCatalog(f,'content').revision,1));
