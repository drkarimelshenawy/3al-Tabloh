#!/usr/bin/env python3
"""Apply official identity to the exact approved modular checkpoint. Never read private keys."""
import json,sys,re,pathlib
root=pathlib.Path(sys.argv[1]); config=pathlib.Path(sys.argv[2])
official='com.altabloh.app'; qa=official+'.driveqa.smart.shared.passenger'; version='1.2.9'; code='1020900'
android=root/'android'; app=android/'app'; public=app/'src/main/assets/public'
cfg=json.loads(config.read_text())
assert cfg['project_info']['project_number']=='316863421809'
client=next(c for c in cfg['client'] if c['client_info']['android_client_info']['package_name']==official)
assert any(c.get('android_info',{}).get('certificate_hash','').lower()=='02832ab211c7e303249edb8517b2b2e6f09ee0f6' for c in client['oauth_client'])
native_client=next(c['client_id'] for c in client['oauth_client'] if c['client_type']==3)
assert native_client.startswith('316863421809-')
assert cfg['project_info']['project_id']=='appcore-2026'
# Use exactly the existing official Firebase configuration, not the altered QA copy.
(app/'google-services.json').write_text(config.read_text())
def rep(path,old,new,count=1):
 p=root/path; s=p.read_text(); actual=s.count(old)
 assert actual>=count,(path,old,actual)
 p.write_text(s.replace(old,new,count))
# explicit runtime identity references; retain Java namespace and shared class paths.
for path in ['android/app/build.gradle','android/app/src/main/java/com/altabloh/app/ComponentPackage.java','android/app/src/main/AndroidManifest.xml','android/app/src/main/res/xml/tabloh_cockpit_shortcuts.xml','android/app/src/main/res/values/strings.xml','android/smartdrive/build.gradle','tests/smart-main-recovery.test.cjs']:
 p=root/path;s=p.read_text();assert qa in s,path;p.write_text(s.replace(qa,official))
rep('android/app/build.gradle','versionCode 1020421','versionCode '+code)
rep('android/app/build.gradle','versionName "1.2.5"','versionName "'+version+'"')
rep('android/app/src/main/java/com/altabloh/app/ComponentPackage.java','VERSION=1020421L','VERSION='+code+'L')
# All on-demand modules remain outside the base and use one signed split each.
rep('android/app/build.gradle','    buildTypes {','    bundle {\n        language { enableSplit = false }\n        density { enableSplit = false }\n        abi { enableSplit = false }\n    }\n    buildTypes {')
# Sideloaded modules use compressed native libraries, as in the tested modular build.
# APKs are downloaded directly rather than through Google Play's transport compression.
p=app/'build.gradle'
p.write_text(p.read_text()+"\nandroidComponents {\n    onVariants(selector().all()) { variant ->\n        variant.packaging.jniLibs.useLegacyPackaging.set(true)\n        variant.packaging.jniLibs.useLegacyPackagingFromBundle.set(true)\n    }\n}\n")
# Explicit NDK selection makes AGP's native debug-symbol stripping deterministic.
for relative in ['android/app/build.gradle','android/navigation/build.gradle']:
 p=root/relative
 t=p.read_text()
 if 'ndkVersion' not in t:
  assert 'android {' in t,relative
  p.write_text(t.replace('android {','android {\n    ndkVersion "27.3.13750724"',1))
# The Smart library is consumed by a separate dynamic feature. Shrinking the
# library in isolation removes externally referenced classes (OwnerLease and
# StudioBoard) even though the final feature bytecode retains their references.
# Preserve the complete library ABI; the base release is already unminified.
p=android/'smartdrive/build.gradle'
s=p.read_text()
old='release {\n            buildConfigField "boolean", "ENABLE_LAWNFEED", "true"\n\n            minifyEnabled true'
new=old.replace('minifyEnabled true','minifyEnabled false')
assert s.count(old)==1, 'unexpected Smart release configuration'
p.write_text(s.replace(old,new,1))
# Unique hosting path for official catalog; old QA and component links stay intact.
rep('android/app/src/main/java/com/altabloh/app/TablohComponentsPlugin.java','/qa/v','/release/v')
# Distinguish native Android audience from original Web/PWA audience. The PWA ID remains untouched.
js=public/'assets/app.js';s=js.read_text();m=re.search(r"const GOOGLE_CLIENT_ID='([^']+)';",s)
assert m and m[1].startswith('868625090522-')
s=s.replace(m[0],m[0]+"\nconst NATIVE_GOOGLE_CLIENT_ID='"+native_client+"';",1)
assert 'verifyGoogleCredential(credential,GOOGLE_CLIENT_ID,nonce)' in s
s=s.replace('verifyGoogleCredential(credential,GOOGLE_CLIENT_ID,nonce)','verifyGoogleCredential(credential,options.nativeSignIn===true?NATIVE_GOOGLE_CLIENT_ID:GOOGLE_CLIENT_ID,nonce)',1)
assert 'fromSettings:!!opts.fromSettings,isActive:active,mayRegister:active' in s
s=s.replace('fromSettings:!!opts.fromSettings,isActive:active,mayRegister:active','fromSettings:!!opts.fromSettings,isActive:active,mayRegister:active,nativeSignIn:true',1)
s=s.replace("const APP_VERSION='1.2.5';","const APP_VERSION='"+version+"';",1);js.write_text(s)
xml=app/'src/main/res/values/tabloh_google_oauth.xml';s=xml.read_text();assert m[1] in s;xml.write_text(s.replace(m[1],native_client))
# Avoid a stale focus-state rejection during a deliberate user tap while still requiring a valid live Activity.
plugin=app/'src/main/java/com/altabloh/app/TablohGooglePlugin.java';s=plugin.read_text();old='activity==null||!activity.hasWindowFocus()||!busy.compareAndSet(false,true)'
assert old in s
s=s.replace(old,'activity==null||activity.isFinishing()||activity.isDestroyed()||!busy.compareAndSet(false,true)',1)
# The AppCore support-registration attempt remains separate and is not required for local sign-in.
plugin.write_text(s)
for p in [root/'package.json',root/'package-lock.json']:
 d=json.loads(p.read_text());assert d['version']=='1.2.5';d['version']=version
 if '' in d.get('packages',{}):d['packages']['']['version']=version
 p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
# Display the same version in the HTML tab, manifest, and runtime.
index=public/'index.html'
html=index.read_text()
assert html.count('<title>3al-Tabloh v1.2.4</title>')==1
index.write_text(html.replace('<title>3al-Tabloh v1.2.4</title>','<title>3al-Tabloh v'+version+'</title>',1))
# Fail hard on a leftover QA identity inside compiled Android sources/assets.
for p in (android).rglob('*'):
 if p.is_file() and p.suffix in {'.java','.kt','.xml','.gradle','.json','.cjs','.js','.mjs','.html','.properties'} and p.stat().st_size<8_000_000:
  assert qa.encode() not in p.read_bytes(),str(p)
assert re.search(r'applicationId\s+"com\.altabloh\.app"',(app/'build.gradle').read_text())
print('Official identity/source gate: package '+official+', '+version+' ('+code+'); distinct Android OAuth audience; three optional modules.')
