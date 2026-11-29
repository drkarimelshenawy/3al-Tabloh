'use strict';
/* Optional Android HOME alias for 3al-Tabloh Drive.
 * The standard LAUNCHER activity remains unchanged; users select HOME in Android.
 * Run AFTER configure-android.cjs on a generated Capacitor Android project.
 */
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..','android','app','src','main');
const manifest=path.join(base,'AndroidManifest.xml');
const activity=path.join(base,'java','com','altabloh','app','MainActivity.java');
const check=process.argv.includes('--check');
if(!fs.existsSync(manifest)||!fs.existsSync(activity))throw Error('Android project missing; generate and configure first');
function verifyOrWrite(file,updated){
 const old=fs.readFileSync(file,'utf8');
 if(check){if(old!==updated)throw Error('Drive HOME integration out of date: '+file);}
 else if(old!==updated)fs.writeFileSync(file,updated);
}
let xml=fs.readFileSync(manifest,'utf8');
const marker='<!-- 3al-Tabloh Drive optional HOME -->';
const alias=`    ${marker}
    <activity-alias
        android:name=".DriveHome"
        android:targetActivity=".MainActivity"
        android:enabled="true"
        android:exported="true"
        android:label="ع التابلوه Drive">
        <intent-filter>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.HOME" />
            <category android:name="android.intent.category.DEFAULT" />
        </intent-filter>
    </activity-alias>
`;
if(!xml.includes(marker)){
 if(!xml.includes('</application>'))throw Error('Unknown Android application manifest');
 if(!/android:name="\.MainActivity"/.test(xml))throw Error('MainActivity not found in manifest');
 xml=xml.replace('</application>',alias+'    </application>');
}
verifyOrWrite(manifest,xml);
let java=fs.readFileSync(activity,'utf8');
const begin='// 3al-Tabloh Drive HOME intent dispatch';
const dispatch=`
        ${begin}
        if (getIntent() != null && getIntent().hasCategory(android.content.Intent.CATEGORY_HOME)
                && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() ->
                getBridge().getWebView().loadUrl("https://localhost/cockpit/index.html"));
        }
`;
if(!java.includes(begin)){
 if(!java.includes('super.onCreate(savedInstanceState);'))throw Error('Capacitor MainActivity onCreate not found');
 java=java.replace('super.onCreate(savedInstanceState);','super.onCreate(savedInstanceState);'+dispatch);
}
verifyOrWrite(activity,java);
console.log('PASS: optional HOME alias and cockpit launch handling installed; standard app LAUNCHER preserved.');
