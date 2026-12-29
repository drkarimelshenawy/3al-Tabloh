#!/usr/bin/env python3
"""Apply verified release-candidate patches to the exact restored archive only.
Run this once on a clean restoration; no repo, Firebase or host writes.
"""
import hashlib, pathlib, subprocess, sys, tempfile
if len(sys.argv)!=3:
    raise SystemExit('usage: prepare-launch-candidate.py RESTORED_SOURCE OFFICIAL_GOOGLE_SERVICES_JSON')
root=pathlib.Path(sys.argv[1]).resolve()
config=pathlib.Path(sys.argv[2]).resolve()
here=pathlib.Path(__file__).resolve().parent
gradle=(root/'android/app/build.gradle').read_text()
identity=(root/'android/app/src/main/java/com/altabloh/app/ComponentPackage.java').read_text()
assert 'versionCode 1020421' in gradle and 'VERSION=1020421L' in identity,'Requires untouched approved QA archive'
def apply(name,expected):
    patch=here/name
    assert hashlib.sha256(patch.read_bytes()).hexdigest()==expected, 'Patch fingerprint mismatch: '+name
    with tempfile.TemporaryDirectory(prefix='launch-patch-') as temp:
        subprocess.run(['git','init','--bare','--quiet',temp], check=True)
        git=['git','--git-dir='+temp,'--work-tree='+str(root),'apply']
        subprocess.run(git+['--check',str(patch)],cwd=root,check=True)
        subprocess.run(git+[str(patch)],cwd=root,check=True)
    print('Applied',name,hashlib.sha256(patch.read_bytes()).hexdigest(),flush=True)
apply('report-calendar-days.patch','bac16a482802d0c115c700bc0f627bc4644bec90379cf96e905ed93c676fdd70')
apply('ocr-launch-fix.patch','450d9120adfc674a3dc2ca6ca4bc51d6a632ab5b0b86e7c3df26ae22bb04d1bc')
model=here/'ArabicIndic.traineddata'
assert hashlib.sha256(model.read_bytes()).hexdigest()=='f5395d9306c26b65df132a61c0903a1439e15b5697afc0a36374ae504ae2324d','Model fingerprint mismatch'
dest=root/'android/receipt_ocr/src/main/assets/public/assets/vendor/receipt-ocr/lang/ArabicIndic.traineddata'
assert not dest.exists(), 'Unexpected previous model'
dest.write_bytes(model.read_bytes())
# All optional OCR assets must match their manifest, and none of the OCR
# engine/lang binaries are added to the base.
for line in (dest.parent.parent/'SHA256SUMS').read_text().splitlines():
    if not line.strip(): continue
    checksum,name=line.split(None,1)
    f=dest.parent.parent/name.strip().lstrip('*')
    assert f.is_file() and hashlib.sha256(f.read_bytes()).hexdigest()==checksum, name
assert not (root/'android/app/src/main/assets/public/assets/vendor/receipt-ocr/lang/ArabicIndic.traineddata').exists()

subprocess.run([sys.executable,str(here/'prepare-official.py'),str(root),str(config)],check=True)
subprocess.run([sys.executable,str(here/'apply-github-components-next.py'),str(root)],check=True)

# Keep the existing Android minimum; recover explicitly on a genuinely unsupported WebView.
apply('webview-compat.patch','28417292dac2c7dda6f5e6dfa3e22db273eb28c0e7a677b4e0dc7747d42152c9')
