const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('src/app/01-foundation-routing.part','utf8');
const fn=name=>source.slice(source.indexOf('async function '+name+'(')).split(/^}/m)[0]+'}';
test('local reminders default on, never change system permission, and remain off after explicit opt-out',async()=>{
 let setting,permission='default',sync=0,requests=0;
 const sandbox={getSetting:async()=>setting,saveSetting:async(_,value)=>{setting={value}},window:{TablohNativeApp:true,TablohPlatform:{supports:()=>true,localNotifications:{permission:async()=>permission,request:async()=>{requests++;return 'granted'}}}},navigator:{},currentLang:'en',toast(){},syncNativeReminders:async()=>{sync++}};
 vm.createContext(sandbox);vm.runInContext(fn('webNotificationState')+'\n'+fn('setWebNotificationsEnabled'),sandbox);
 assert.equal((await sandbox.webNotificationState()).enabled,true);
 await sandbox.setWebNotificationsEnabled(false);permission='granted';
 assert.equal((await sandbox.webNotificationState()).enabled,false);
 assert.equal((await sandbox.webNotificationState()).permission,'granted');
 assert.equal(requests,0);assert.equal(sync,1);
});
