'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../cockpit/appearance-images.js'),'utf8');
const prefix='3al-tabloh:appearance-image:v1:';
function harness(){
 const values=new Map();let next=0,lockDepth=0;
 const store={get length(){return values.size},key:i=>[...values.keys()][i]??null,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const navigator={locks:{request:async(name,fn)=>{assert.equal(name,prefix);lockDepth++;try{return fn()}finally{lockDepth--}}}};
 const scope={localStorage:store,navigator,crypto:{randomUUID:()=>String(++next).padStart(36,'0')},TablohStudioLibrary:{validPhoto:value=>typeof value==='string'&&value.startsWith('sample-photo:')}};
 vm.runInNewContext(source,scope);
 const photos=scope.TablohAppearanceImages,stage=()=>photos.stage('sample-photo:'+next);
 const count=()=>[...values.keys()].filter(k=>k.startsWith(prefix)).length;
 function save(id,record='active-auto',field='wallpaperRef'){
  return photos.transaction(locked=>{
   assert.ok(lockDepth===1);
   const row={[field]:id},tx=photos.keep(row,locked);
   store.setItem(record,JSON.stringify(row));tx.done();photos.collect(locked);
  });
 }
 return {count,photos,stage,save,store,navigator};
}
test('repeat replacements while another mode, shelf, named preset and legacy photo remain intact',async()=>{
 const {count,photos,stage,save,store}=harness(),first=stage();
 await save(first);
 store.setItem('preset',JSON.stringify({appearance:{wallpaperRef:first}}));
 const drive=stage();await save(drive,'active-drive','vehiclePhotoRef');
 const shelf=stage();await save(shelf,'shelf-auto');
 store.setItem('legacy-photo','unchanged');store.setItem('garage-record','unchanged');
 for(let i=0;i<15;i++)await save(stage());
 assert.equal(count(),4);
 for(const id of [first,drive,shelf])assert.ok(photos.read(id));
 assert.equal(store.getItem('legacy-photo'),'unchanged');
 assert.equal(store.getItem('garage-record'),'unchanged');
});
test('old orphan keys at capacity are reclaimable and a rolled-back write leaves referenced bytes untouched',async()=>{
 const {count,photos,stage,save,store}=harness(),first=stage();await save(first);
 for(let i=0;i<11;i++){const id=stage();const tx=photos.keep({wallpaperRef:id});tx.done()}
 assert.equal(count(),12);
 const next=stage();
 await photos.transaction(locked=>{
  const tx=photos.keep({wallpaperRef:next},locked);
  tx.undo();
 });
 assert.equal(count(),1);
 assert.ok(photos.read(first));
 assert.equal(JSON.parse(store.getItem('active-auto')).wallpaperRef,first);
});
test('a full vault of referenced photos is not pruned or overwritten',async()=>{
 const {count,photos,stage,save}=harness(),ids=[];
 for(let i=0;i<12;i++){const id=stage();await save(id,'preset-'+i);ids.push(id)}
 await assert.rejects(save(stage()),/photo-capacity/);
 assert.equal(count(),12);
 for(const id of ids)assert.ok(photos.read(id));
});
test('a storage-read failure never deletes a photo; unsupported WebViews do not sweep',async()=>{
 const {count,photos,stage,save,store,navigator}=harness(),first=stage();
 await save(first);
 store.setItem('unreadable','record');
 const read=store.getItem;
 store.getItem=k=>{if(k==='unreadable')throw Error('storage');return read(k)};
 await save(stage());
 assert.equal(count(),2);
 store.getItem=read;
 delete navigator.locks;
 await photos.transaction(locked=>photos.collect(locked));
 assert.equal(count(),2);
});
