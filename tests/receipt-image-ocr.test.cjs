const test=require('node:test'),assert=require('node:assert/strict');
const {create,MAX_BYTES}=require('../assets/receipt-image-ocr.js');
const file={type:'image/png',size:1024};
const baseURL='https://localhost/assets/vendor/receipt-ocr/';
const decode=async()=>({width:100,height:100,close(){}});
function fixture(extra={}){let calls=0,closed=0,options,langs;const service=create({baseURL,decode,createWorker:async(l,_,o)=>{calls++;langs=l;options=o;return{recognize:async()=>({data:{text:'Total: 450.00'}}),terminate:async()=>{closed++}}},...extra});return{service,get calls(){return calls},get closed(){return closed},get options(){return options},get langs(){return langs}}}
test('returns text and closes worker; offline paths',async()=>{const x=fixture();assert.equal(await x.service.recognize(file),'Total: 450.00');assert.deepEqual(x.langs,['ara','eng']);assert.equal(x.options.workerPath,baseURL+'worker.min.js');assert.equal(x.options.corePath,baseURL+'core/tesseract-core-lstm.wasm.js');assert.equal(x.options.langPath,baseURL+'lang/');assert.equal(x.options.workerBlobURL,false);assert.equal(x.closed,1)});
test('blocks nonimages',async()=>{const x=fixture();await assert.rejects(x.service.recognize({type:'application/pdf',size:1}),/invalid/);assert.equal(x.calls,0)});
test('blocks oversized files',async()=>{const x=fixture();await assert.rejects(x.service.recognize({...file,size:MAX_BYTES+1}),/invalid/);assert.equal(x.calls,0)});
test('blocks oversized decoded images',async()=>{const x=fixture({decode:async()=>({width:10000,height:10000})});await assert.rejects(x.service.recognize(file),/image-size/);assert.equal(x.calls,0)});
test('blocks concurrent jobs',async()=>{const x=fixture();const a=x.service.recognize(file);await assert.rejects(x.service.recognize(file),/busy/);await a});
test('terminates worker on engine error',async()=>{let closed=0;const x=fixture({createWorker:async()=>({recognize:async()=>{throw Error('failure')},terminate:async()=>{closed++}})});await assert.rejects(x.service.recognize(file),/failure/);assert.equal(closed,1)});
test('timeout terminates running worker',async()=>{let closed=0;const x=fixture({timeoutMs:10,createWorker:async()=>({recognize:()=>new Promise(()=>{}),terminate:async()=>{closed++}})});await assert.rejects(x.service.recognize(file),/timeout/);assert.equal(closed,1)});
test('late initialization is cleaned up after timeout',async()=>{let closed=0;const x=fixture({timeoutMs:10,createWorker:async()=>{await new Promise(r=>setTimeout(r,30));return{terminate:async()=>{closed++}}}});await assert.rejects(x.service.recognize(file),/timeout/);await new Promise(r=>setTimeout(r,40));assert.equal(closed,1)});
