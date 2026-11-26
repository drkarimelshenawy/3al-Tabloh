import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decodeBulletin} from '../assets/appcore-bulletin.mjs';
const f={appId:{stringValue:'3al-tabloh'},active:{booleanValue:true},revision:{integerValue:'1'},title:{stringValue:'Title'},body:{stringValue:'Body'}};
test('valid bulletin',()=>assert.equal(decodeBulletin(f).revision,1));
test('inactive denied',()=>assert.equal(decodeBulletin({...f,active:{booleanValue:false}}),null));
test('wrong app denied',()=>assert.equal(decodeBulletin({...f,appId:{stringValue:'exmore'}}),null));
test('oversize denied',()=>assert.equal(decodeBulletin({...f,body:{stringValue:'x'.repeat(1001)}}),null));
