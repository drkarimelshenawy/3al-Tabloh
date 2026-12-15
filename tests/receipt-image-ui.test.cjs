const {test}=require('node:test');const assert=require('node:assert/strict');const {createController}=require('../assets/receipt-image-ui.js');
function fixture(){let safe=true,rev=0,text='old',states=[],resolve,reject;const c=createController({recognize:()=>new Promise((a,b)=>{resolve=a;reject=b}),safe:()=>safe,revision:()=>rev,readText:()=>text,writeText:x=>{text=x},onState:x=>states.push(x)});return {c,states,resolve:x=>resolve(x),reject:()=>reject(Error()),unsafe:()=>safe=false,edit:x=>{rev++;text=x},get:()=>text};}
test('successful OCR stages text only',async()=>{const f=fixture(),p=f.c.run({});f.resolve(' new ');assert.equal(await p,true);assert.equal(f.get(),'new');assert.deepEqual(f.states,['reading','ready','idle']);});
test('manual edits are not overwritten',async()=>{const f=fixture(),p=f.c.run({});f.edit('manual');f.resolve('ocr');assert.equal(await p,false);assert.equal(f.get(),'manual');});
test('unsafe driving transition discards result',async()=>{const f=fixture(),p=f.c.run({});f.unsafe();f.resolve('ocr');assert.equal(await p,false);assert.equal(f.get(),'old');});
test('invalidated context discards result',async()=>{const f=fixture(),p=f.c.run({});f.c.invalidate();f.resolve('ocr');assert.equal(await p,false);assert.equal(f.get(),'old');});
test('concurrent request rejected',async()=>{const f=fixture(),p=f.c.run({});assert.equal(await f.c.run({}),false);f.resolve('ocr');assert.equal(await p,true);});
test('empty results are not applied',async()=>{const f=fixture(),p=f.c.run({});f.resolve('   ');assert.equal(await p,false);assert.equal(f.get(),'old');});
test('engine error preserves manual text and unlocks',async()=>{const f=fixture(),p=f.c.run({});f.reject();assert.equal(await p,false);assert.equal(f.get(),'old');assert.equal(f.c.busy(),false);});
test('unsafe initial request never starts',async()=>{const f=fixture();f.unsafe();assert.equal(await f.c.run({}),false);assert.deepEqual(f.states,[]);});
test('oversize text is not applied',async()=>{const f=fixture(),p=f.c.run({});f.resolve('x'.repeat(12001));assert.equal(await p,false);assert.equal(f.get(),'old');});
