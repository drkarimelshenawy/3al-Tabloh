'use strict';

// A three-part release uses zero in the legacy fourth slot. This preserves
// Android/AppCore upgrade order and the exact names of older builds.
function releaseCode(name){
 if(typeof name!=='string'||!/^(0|[1-9]\d?)(\.(0|[1-9]\d?)){2,3}$/.test(name))throw Error('Invalid three- or four-part release version '+name);
 const [major,minor,patch,hotfix=0]=name.split('.').map(Number);
 const code=major*1000000+minor*10000+patch*100+hotfix;
 if(!Number.isSafeInteger(code)||code<1||code>2100000000)throw Error('Invalid Android release code '+code);
 return code;
}
module.exports={releaseCode};
