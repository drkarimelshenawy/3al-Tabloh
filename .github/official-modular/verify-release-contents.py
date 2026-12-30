#!/usr/bin/env python3
"""Audit packaged source assets, app-owned DEX linkage, and exact base compatibility."""
import hashlib, json, pathlib, sys, zipfile, importlib.util, re, subprocess
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('linkage', HERE/'verify-smart-linkage.py')
link=importlib.util.module_from_spec(spec);spec.loader.exec_module(link)

def sha(b): return hashlib.sha256(b).hexdigest()
def assets(src,apk,modules):
    expected={}
    for mod in modules:
        root=src/'android'/mod/'src/main/assets'
        for p in root.rglob('*'):
            if p.is_file():
                name='assets/'+p.relative_to(root).as_posix()
                data=p.read_bytes()
                if name in expected and expected[name]!=data:
                    raise AssertionError(f'asset collision {name}')
                expected[name]=data
    with zipfile.ZipFile(apk) as z:
        missing=sorted(set(expected)-set(z.namelist()))
        changed=sorted(name for name,b in expected.items() if name not in missing and z.read(name)!=b)
        assert not missing and not changed,(str(apk),missing,changed)
    return len(expected)

def code_payload(apk):
    with zipfile.ZipFile(apk) as z:
        return {n:sha(z.read(n)) for n in z.namelist() if re.fullmatch(r'classes\d*\.dex|resources\.arsc|AndroidManifest\.xml',n)}

def package_check(base,apk,mods):
    bd, br=link.dex_classes(base)
    sd,sr=link.dex_classes(apk)
    unresolved=sorted(t for t in br|sr if t.startswith(link.PREFIXES) and t not in bd|sd)
    assert not unresolved and not (bd&sd),(apk,unresolved,sorted(bd&sd))
    return {'definitions':len(sd),'asset_count':assets(SRC,apk,mods),'unresolved_internal':unresolved,'duplicate_definitions':len(bd&sd)}

SRC=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2])
if len(sys.argv)>3 and sys.argv[3:] not in (['--candidate-130'],['--candidate-131']):raise SystemExit('Unknown verification options')
version,build=('1.3.1',1030100) if sys.argv[3:]==['--candidate-131'] else ('1.3.0',1030000) if sys.argv[3:]==['--candidate-130'] else ('1.2.9',1020900)
base=out/f'3al-Tabloh-{version}.apk';host=out/f'components/release/v{build}'
report={'base':{'definitions':len(link.dex_classes(base)[0]),'asset_count':assets(SRC,base,['app'])},'modules':{}}
for p in sorted(host.rglob('*.apk')):
    mod='navigation' if p.name=='navigation.apk' else p.stem
    if mod=='tabloh_smart':link.verify(base,p)
    report['modules'][str(p.relative_to(host))]=package_check(base,p,[mod])
assert len(report['modules'])==6
smart=host/'tabloh_smart/tabloh_smart.apk'
ocr=host/'receipt_ocr/receipt_ocr.apk'
nav=host/'navigation/x86_64/navigation.apk'
inventory=subprocess.run([sys.executable,str(HERE/'verify-source-inventory.py'),str(SRC),str(base),str(smart),str(nav),str(ocr)],capture_output=True,text=True)
(out/'SOURCE-INVENTORY-AUDIT.json').write_text(inventory.stdout)
if inventory.returncode:
    print(inventory.stderr,file=sys.stderr)
    raise SystemExit('STOP: source inventory gate failed')
member_spec=importlib.util.spec_from_file_location('member_audit',HERE/'verify-dex-members.py')
member_audit=importlib.util.module_from_spec(member_spec);member_spec.loader.exec_module(member_audit)
for p in sorted(host.rglob('*.apk')):
    result=member_audit.audit([base,p])
    report['modules'][str(p.relative_to(host))]['definite_missing_members']=result['definite_missing_members']
    report['modules'][str(p.relative_to(host))]['unresolved_external_inheritance_count']=len(result['unresolved_external_inheritance'])
    assert not result['missing_class_references'] and not result['definite_missing_members'], (p,result)

old=json.loads((HERE/'official-1020800-base-fingerprint.json').read_text())
actual=code_payload(base)
report['base_payload_matches_1_2_8']=actual==old
# A new version intentionally changes base DEX/manifest; never present equality
# to the old base as a condition for successful in-place Android upgrade.
report['base_payload_differences']=sorted(k for k in set(actual)|set(old) if actual.get(k)!=old.get(k))
(out/'RELEASE-CONTENT-AUDIT.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
