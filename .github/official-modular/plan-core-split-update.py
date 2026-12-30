#!/usr/bin/env python3
"""Preflight for a *lab-only* atomic Core upgrade, not integrated in AppCore.
Supply previously installed module IDs from the device and matching signed APKs.
No network, device access, installer execution, signing, or publishing.
"""
import argparse, importlib.util, json, os, pathlib, shlex
spec=importlib.util.spec_from_file_location("exporter",pathlib.Path(__file__).with_name("export-component-revision.py"))
exp=importlib.util.module_from_spec(spec);spec.loader.exec_module(exp)

def plan(current,target,installed,candidates,abi):
    exp.require(1020800<=current<target,"target Core must have a newer versionCode")
    exp.require(abi in exp.ABIS,"unsupported ABI")
    exp.require(len(set(installed))==len(installed) and set(installed)<=set(exp.LIMITS),"unknown or duplicate installed split")
    exp.require(set(candidates)==set(installed),"must stage exactly the installed splits")
    result=[]
    for module in sorted(installed):
        item=candidates[module]
        exp.require(item["build"]==target,"old-build split cannot be inherited")
        exp.require(item["abi"]==(abi if module=="navigation" else ""),"wrong ABI")
        result.append(item["file"])
    return result

def main():
    p=argparse.ArgumentParser()
    p.add_argument("base",type=pathlib.Path);p.add_argument("current",type=int);p.add_argument("target",type=int)
    p.add_argument("--abi",required=True,choices=exp.ABIS)
    p.add_argument("--installed",nargs="*",choices=exp.LIMITS,required=True)
    p.add_argument("--split",nargs=3,action="append",metavar=("MODULE","REVISION","APK"),default=[])
    p.add_argument("--expected-base-sha256",required=True)
    a=p.parse_args()
    exp.require(len({v[0] for v in a.split})==len(a.split),"duplicate candidate")
    bt=pathlib.Path(os.environ["ANDROID_HOME"])/"build-tools/36.0.0"
    exp.require(exp.digest(a.base)==a.expected_base_sha256,"unexpected Core digest")
    exp.verify_apk(a.base,bt,None,a.target,0,"")
    candidates={}
    for module,revision,file in a.split:
        exp.require(module in exp.LIMITS,"unknown candidate")
        rv=int(revision);exp.require(0<=rv<=2147483647,"invalid revision")
        apk=pathlib.Path(file);abi=a.abi if module=="navigation" else ""
        exp.verify_apk(apk,bt,module,a.target,rv,abi)
        if module=="tabloh_smart":exp.run("python3",pathlib.Path(__file__).with_name("verify-smart-linkage.py"),a.base,apk)
        candidates[module]={"build":a.target,"abi":abi,"file":str(apk.resolve())}
    files=plan(a.current,a.target,a.installed,candidates,a.abi)
    command=["adb","install-multiple","-r",str(a.base.resolve()),*files] if files else ["adb","install","-r",str(a.base.resolve())]
    print(json.dumps({"status":"verified-lab-plan-only","current":a.current,"target":a.target,"installed":a.installed,"command":shlex.join(command)},indent=2))
if __name__=="__main__":main()
