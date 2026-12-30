#!/usr/bin/env python3
"""Validate an already signed feature APK and export an unpublished revision.
Requires the original official key locally; never modifies a release or signs an APK.
The APK must be built against the exact base of the intended version. Static checks
are not a substitute for a device upgrade test.
"""
import argparse, hashlib, json, os, pathlib, re, shutil, subprocess, tempfile, zipfile
SIGNER="d37d7e20cddce4324f0f6f5d88b0995773fbacf4f1d898351d06887e3194eda3"
ABIS=("arm64-v8a","armeabi-v7a","x86","x86_64")
LIMITS={"tabloh_smart":48,"receipt_ocr":12,"navigation":64}
PACKAGE="com.altabloh.app"

def require(ok, message):
    if not ok: raise ValueError(message)

def run(*args):
    return subprocess.run([str(a) for a in args],check=True,text=True,capture_output=True).stdout

def digest(path):
    with path.open("rb") as f: return hashlib.file_digest(f,"sha256").hexdigest()

def verify_manifest(manifest, module, build, revision):
    require(re.search(r'(?m)^\s*A: package="'+re.escape(PACKAGE)+r'"',manifest),"wrong package")
    def number(name):
        m=re.search(r'(?m)^\s*A: android:'+name+r'\([^\n]*?\)=\(type 0x10\)(0x[0-9a-fA-F]+)',manifest)
        return int(m.group(1),16) if m else 0
    require(number("versionCode")==build,"wrong Android versionCode")
    require(not re.search(r'android:debuggable[^\n]*0xffffffff',manifest),"debug build")
    if module:
        require(re.search(r'(?m)^\s*A: split="'+re.escape(module)+r'"',manifest),"wrong split")
        require(re.search(r'android:isFeatureSplit[^\n]*0xffffffff',manifest),"not a feature")
        require(number("revisionCode")==revision,"binary APK revision does not match requested revision")
    else:
        require(not re.search(r'(?m)^\s*A: split=',manifest),"expected base APK")

def verify_apk(apk, bt, module, build, revision, abi):
    verify_manifest(run(bt/"aapt","dump","xmltree",apk,"AndroidManifest.xml"),module,build,revision)
    cert=run(bt/"apksigner","verify","--verbose","--print-certs",apk)
    require(re.findall(r'(?m)^Signer #\d+ certificate SHA-256 digest: ([0-9a-f]+)$',cert)==[SIGNER],"wrong official signer")
    require("Verified using v2 scheme (APK Signature Scheme v2): true" in cert,"APK v2 verification failed")
    require("Verified using v3 scheme (APK Signature Scheme v3): true" in cert,"APK v3 verification failed")
    run(bt/"zipalign","-c","-P","16","4",apk)
    with zipfile.ZipFile(apk) as z:
        require(z.testzip() is None,"invalid ZIP")
        libs={name.split("/")[1] for name in z.namelist() if name.startswith("lib/") and name.endswith(".so")}
        if module:
            require(libs==({abi} if abi else set()),"wrong native ABI")
            require(0<apk.stat().st_size<=LIMITS[module]*1024*1024,"component too large")
            if abi:
                require(all(f.compress_type==zipfile.ZIP_DEFLATED for f in z.infolist() if f.filename.startswith("lib/") and f.filename.endswith(".so")),"unexpected native library compression")
    return digest(apk)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("base",type=pathlib.Path);p.add_argument("apk",type=pathlib.Path)
    p.add_argument("module",choices=LIMITS);p.add_argument("build",type=int);p.add_argument("revision",type=int)
    p.add_argument("keystore",type=pathlib.Path);p.add_argument("output",type=pathlib.Path)
    p.add_argument("--abi",choices=ABIS,default="")
    p.add_argument("--expected-base-sha256",required=True)
    a=p.parse_args()
    require(a.build>1020800 and 1<=a.revision<=2147483647,"invalid revision/build")
    require(bool(a.abi)==(a.module=="navigation"),"select one ABI for navigation only")
    require(not a.output.exists(),"output must be a new directory")
    require(digest(a.base)==a.expected_base_sha256,"base digest mismatch")
    bt=pathlib.Path(os.environ["ANDROID_HOME"])/"build-tools/36.0.0"
    recipe=pathlib.Path(__file__).resolve().parent
    verify_apk(a.base,bt,None,a.build,0,"")
    sha=verify_apk(a.apk,bt,a.module,a.build,a.revision,a.abi)
    if a.module=="tabloh_smart": run("python3",recipe/"verify-smart-linkage.py",a.base,a.apk)
    prefix=a.module+("-"+a.abi if a.abi else "")
    data={"schema":2,"package":PACKAGE,"versionCode":a.build,"module":a.module,"file":a.module+".apk","revision":a.revision,"bytes":a.apk.stat().st_size,"sha256":sha}
    if a.abi:data["abi"]=a.abi
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=a.output.parent) as tmp:
        stage=pathlib.Path(tmp)/"staged";stage.mkdir()
        payload=stage/f"{prefix}.r{a.revision}.apk";shutil.copyfile(a.apk,payload)
        require(digest(payload)==sha,"APK copy mismatch")
        cat=stage/f"{prefix}.update.catalog.json";cat.write_text(json.dumps(data,separators=(",",":")))
        sig=stage/f"{prefix}.update.catalog.sig"
        run("java",recipe/"OfficialCatalogSigner.java",a.keystore,cat,sig)
        with zipfile.ZipFile(stage/f"{prefix}.r{a.revision}.local.zip","w",zipfile.ZIP_DEFLATED) as z:
            for src,name in [(cat,"catalog.json"),(sig,"catalog.sig"),(payload,data["file"])]:z.write(src,name)
        stage.rename(a.output)
    print("Staged only. Publish immutable APK first and matching signed update catalog pair last after device approval; do not replace legacy artifacts.")
if __name__=="__main__": main()
