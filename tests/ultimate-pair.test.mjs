import test from 'node:test';
import assert from 'node:assert/strict';
import {setPilotToken,isPaired} from '../assets/appcore-pair.mjs';
const data=new Map();
globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
test('pair and revoke only with an owner issued capability',()=>{
 assert.equal(isPaired(),false);
 assert.throws(()=>setPilotToken('invalid'));
 assert.equal(setPilotToken('a'.repeat(64)),true);
 assert.equal(isPaired(),true);
 assert.equal(setPilotToken(''),false);
 assert.equal(isPaired(),false);
});
