#!/usr/bin/env python3
"""Set 1.3.1 identity only AFTER the approved 1.3.0 + updater fix materialization."""
import pathlib,sys,json
root=pathlib.Path(sys.argv[1])
def replace(path,old,new):
 p=root/path
 s=p.read_text()
 assert s.count(old)==1,(path,old,s.count(old))
 p.write_text(s.replace(old,new,1))
replace('android/app/build.gradle','versionCode 1030000','versionCode 1030100')
replace('android/app/build.gradle','versionName "1.3.0"','versionName "1.3.1"')
replace('android/app/src/main/java/com/altabloh/app/ComponentPackage.java','VERSION=1030000L','VERSION=1030100L')
# Previous 1.3.0 materializer bumped native metadata but left the 1.2.9 web label.
replace('android/app/src/main/assets/public/assets/app.js',"const APP_VERSION='1.2.9';","const APP_VERSION='1.3.1';")
replace('android/app/src/main/assets/public/index.html','<title>3al-Tabloh v1.2.9</title>','<title>3al-Tabloh v1.3.1</title>')
for name in ['package.json','package-lock.json']:
 p=root/name
 d=json.loads(p.read_text())
 assert d['version']=='1.2.9'
 d['version']='1.3.1'
 if '' in d.get('packages',{}):
  assert d['packages']['']['version']=='1.2.9'
  d['packages']['']['version']='1.3.1'
 p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
print('Synchronized native build, catalog contract and UI identity: 1.3.1 / 1030100; no optional module source changed.')
