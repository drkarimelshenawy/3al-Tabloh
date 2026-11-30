'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),base=path.join(root,'android/app/src/main'),check=process.argv.includes('--check');
function update(file,value){if(check){if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==value)throw Error('Trip integration out of date: '+file)}else fs.writeFileSync(file,value)}
const manifest=path.join(base,'AndroidManifest.xml'),activity=path.join(base,'java/com/altabloh/app/MainActivity.java');
let xml=fs.readFileSync(manifest,'utf8');
for(const permission of ['FOREGROUND_SERVICE','FOREGROUND_SERVICE_LOCATION','ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','POST_NOTIFICATIONS'])if(!xml.includes('android.permission.'+permission+'"'))xml=xml.replace('<application','<uses-permission android:name="android.permission.'+permission+'" />\n    <application');
if(!xml.includes('android:name=".TablohTripService"'))xml=xml.replace('</application>','<service android:name=".TablohTripService" android:exported="false" android:foregroundServiceType="location" android:stopWithTask="false" />\n    </application>');
update(manifest,xml);
let java=fs.readFileSync(activity,'utf8');
if(!java.includes('registerPlugin(TablohTripPlugin.class);'))java=java.replace('super.onCreate(savedInstanceState);','registerPlugin(TablohTripPlugin.class);\n        super.onCreate(savedInstanceState);');
if(!java.includes('registerPlugin(TablohNavigationPlugin.class);'))java=java.replace('super.onCreate(savedInstanceState);','registerPlugin(TablohNavigationPlugin.class);\n        super.onCreate(savedInstanceState);');
update(activity,java);
for(const name of ['TablohTripPlugin.java','TablohTripService.java','TablohNavigationPlugin.java'])update(path.join(base,'java/com/altabloh/app',name),fs.readFileSync(path.join(root,'src/native/android',name),'utf8'));
