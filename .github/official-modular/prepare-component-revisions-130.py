#!/usr/bin/env python3
"""Opt-in development patch on an already restored/prepared official candidate."""
import argparse, pathlib, subprocess
p=argparse.ArgumentParser()
p.add_argument("source", type=pathlib.Path)
p.add_argument("--module", choices=("tabloh_smart","receipt_ocr","navigation"))
p.add_argument("--revision", type=int)
a=p.parse_args()
source=a.source.resolve()
patch=pathlib.Path(__file__).resolve().with_name("component-revisions-130.patch")
if (a.module is None)!=(a.revision is None) or a.revision is not None and not 1<=a.revision<=2147483647:
    p.error("module and positive revision must be specified together")
subprocess.run(["git","apply","--check",str(patch)],cwd=source,check=True)
subprocess.run(["git","apply",str(patch)],cwd=source,check=True)
if a.module:
    manifest=source/"android"/a.module/"src/main/AndroidManifest.xml"
    s=manifest.read_text()
    if s.count("<manifest ")!=1 or "android:revisionCode=" in s:
        raise SystemExit("Unexpected manifest")
    manifest.write_text(s.replace("<manifest ",f'<manifest android:revisionCode="{a.revision}" ',1))
    print("Manifest request only: verify final binary APK revision before signing a catalog.")
print("Applied development patch. No version bump, signing or publishing was performed.")
