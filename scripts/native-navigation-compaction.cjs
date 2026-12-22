'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
// Keep the existing 8 MiB native core ceiling without changing public names,
// original source or web distribution. Never compress or reorder expressions.
function compactNavigation(bytes){
 if(bytes.length<=64*1024)return bytes;
 const cli=require.resolve('terser/bin/terser');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tabloh-nav-'));
 try{
  const input=path.join(tmp,'input.js'),output=path.join(tmp,'output.js');
  fs.writeFileSync(input,bytes);
  execFileSync(process.execPath,[cli,input,'--mangle','keep_fnames=true,keep_classnames=true','--comments','/^!|@license|@preserve|@cc_on|SPDX/','--output',output]);
  execFileSync(process.execPath,['--check',output]);
  const result=fs.readFileSync(output);
  if(result.length>=bytes.length)throw Error('Native navigation compaction did not reduce size');
  return result;
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
module.exports={compactNavigation};
