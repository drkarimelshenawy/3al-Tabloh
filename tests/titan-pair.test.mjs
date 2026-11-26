import test from 'node:test';import assert from 'node:assert/strict';import {heartbeatRequest} from '../assets/appcore-pair.mjs';
test('bounded heartbeat',()=>{const w=heartbeatRequest('a'.repeat(64),81).writes[0];assert.equal(w.currentDocument.exists,true);assert.equal(w.updateTransforms[0].setToServerValue,'REQUEST_TIME');assert.deepEqual(w.updateMask.fieldPaths,['versionCode'])});
test('reject invalid credentials',()=>{assert.throws(()=>heartbeatRequest('bad',1));assert.throws(()=>heartbeatRequest('a'.repeat(64),0));assert.throws(()=>heartbeatRequest('a'.repeat(64),1.5))});
