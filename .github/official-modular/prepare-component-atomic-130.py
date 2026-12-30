#!/usr/bin/env python3
"""Opt-in 1.3.0 preparation starting from the clean official 1.2.9 prepared source."""
import argparse,pathlib,subprocess
p=argparse.ArgumentParser()
p.add_argument("source",type=pathlib.Path)
p.add_argument("--module",choices=("tabloh_smart","receipt_ocr","navigation"))
p.add_argument("--revision",type=int)
p.add_argument("--lab-launcher",action="store_true",help="Add QA-only launcher fixture to Smart; never publish it")
a=p.parse_args()
if (a.module is None)!=(a.revision is None) or a.revision is not None and not 1<=a.revision<=2147483647:p.error("module and positive revision must be paired")
if a.lab_launcher and a.module!="tabloh_smart":p.error("lab launcher requires a Smart revision")
here=pathlib.Path(__file__).resolve().parent;src=a.source.resolve()
# Both patches are opt-in. The original official candidate recipe is not modified.
subprocess.run(["python3",str(here/"prepare-component-revisions-130.py"),str(src)],check=True)
patch=here/"component-atomic-130.patch"
subprocess.run(["git","apply","--check",str(patch)],cwd=src,check=True)
subprocess.run(["git","apply",str(patch)],cwd=src,check=True)
# Durable core APK downloader (independent from component downloads).
resume_patch=here/"app-update-resume.patch"
subprocess.run(["git","apply","--check",str(resume_patch)],cwd=src,check=True)
subprocess.run(["git","apply",str(resume_patch)],cwd=src,check=True)
if a.module:
 manifest=src/"android"/a.module/"src/main/AndroidManifest.xml"
 s=manifest.read_text()
 if s.count("<manifest ")!=1 or "android:revisionCode=" in s:raise SystemExit("Unexpected manifest")
 s=s.replace("<manifest ",f'<manifest android:revisionCode="{a.revision}" ',1)
 if a.lab_launcher:
  # Inert fixture: shared ABI, not exported and no new Android HOME alias.
  fixture=src/"android/tabloh_smart/src/main/java/com/altabloh/app/smart/launchers/LabLauncherActivity.java"
  if fixture.exists():raise SystemExit("Lab fixture already exists")
  fixture.parent.mkdir(parents=True,exist_ok=True);fixture.write_text((here/"LabLauncherActivity.java").read_text())
  s=s.replace("</application>",'''<activity android:name="com.altabloh.app.smart.launchers.LabLauncherActivity" android:exported="false" android:label="QA Launcher (local test)">
    <meta-data android:name="com.altabloh.smart.launcher.id" android:value="qa-launcher"/>
    <meta-data android:name="com.altabloh.smart.launcher.api" android:value="1"/>
  </activity></application>''')
 manifest.write_text(s)
print("Prepared 1.3.0 / 1030000 development source. Build, verify and test locally before release.")
