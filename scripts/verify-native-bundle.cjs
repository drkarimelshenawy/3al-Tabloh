'use strict';
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
if(!fs.existsSync('dist-android/index.html'))throw Error('Android bundle missing');
const result=spawnSync(process.execPath,['--test','tests/android-native-contract.test.cjs'],{stdio:'inherit',env:{...process.env,TABLOH_REQUIRE_NATIVE_BUNDLE:'1'}});
if(result.error)throw result.error;
process.exit(result.status===0?0:1);
