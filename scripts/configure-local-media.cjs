'use strict';
// Idempotently reconstruct the local playback service after Capacitor sync.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const native=path.join(root,'android','app','src','main');
const java=path.join(native,'java','com','altabloh','app'),check=process.argv.includes('--check');
const update=(file,after)=>{
 const before=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
 if(check&&before!==after)throw Error('Android local media config is stale: '+file);
 if(!check&&before!==after)fs.writeFileSync(file,after,'utf8');
};
for(const name of ['TablohLocalPlaybackService','TablohLocalPlaybackPlugin']){
 const source=fs.readFileSync(path.join(root,'src','native','android',name+'.java'),'utf8');
 if(!source.startsWith('package com.altabloh.app;'))throw Error('Unexpected local media identity');
 update(path.join(java,name+'.java'),source);
}
function insert(file,hook,anchor,placement){
 const before=fs.readFileSync(file,'utf8');
 if(before.includes(hook))return;
 if(before.split(anchor).length!==2)throw Error('Expected one local media config anchor: '+file);
 update(file,before.replace(anchor,placement));
}
const activity=path.join(java,'MainActivity.java'),register='registerPlugin(TablohLocalPlaybackPlugin.class);';
insert(activity,register,'super.onCreate(savedInstanceState);',register+'\n        super.onCreate(savedInstanceState);');
const manifest=path.join(native,'AndroidManifest.xml');
for(const name of ['FOREGROUND_SERVICE','FOREGROUND_SERVICE_MEDIA_PLAYBACK']){
 const permission='android.permission.'+name;
 insert(manifest,'android:name="'+permission+'"','<application','<uses-permission android:name="'+permission+'" />\n    <application');
}
insert(manifest,'android:name=".TablohLocalPlaybackService"','</application>',
 '    <service android:name=".TablohLocalPlaybackService" android:exported="false" android:foregroundServiceType="mediaPlayback">\n'+
 '            <intent-filter><action android:name="androidx.media3.session.MediaSessionService" /></intent-filter>\n'+
 '        </service>\n    </application>');
const gradle=path.join(root,'android','app','build.gradle');
const deps=[
 'implementation "androidx.media3:media3-exoplayer:1.8.0"',
 'implementation "androidx.media3:media3-session:1.8.0"'
];
const g=fs.readFileSync(gradle,'utf8'), missing=deps.filter(dep=>!g.includes(dep));
if(missing.length){
 const anchor='implementation "com.google.firebase:firebase-perf"';
 if(g.split(anchor).length!==2)throw Error('Local media dependency anchor missing');
 update(gradle,g.replace(anchor,anchor+'\n    '+missing.join('\n    ')));
}
console.log('PASS app-private Media3 local playback service and scoped foreground media permission');
