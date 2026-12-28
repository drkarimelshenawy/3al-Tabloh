#!/usr/bin/env python3
import json,pathlib,re,sys,importlib.util,zipfile
root=pathlib.Path(sys.argv[1])/'android'; base=pathlib.Path(sys.argv[2]); smart=pathlib.Path(sys.argv[3]); nav=pathlib.Path(sys.argv[4]); ocr=pathlib.Path(sys.argv[5])
from os import environ
spec=importlib.util.spec_from_file_location('dex',pathlib.Path(__file__).parent/'verify-smart-linkage.py')
link=importlib.util.module_from_spec(spec);spec.loader.exec_module(link)
sets={k:link.dex_classes(p)[0] for k,p in [('base',base),('smart',smart),('nav',nav),('ocr',ocr)]}
report={}
for mod,package in [('app','base'),('smartdrive','smart'),('tabloh_smart','smart'),('smart_metadata','base'),('shared_diagnostics','base'),('navigation','nav'),('receipt_ocr','ocr'),('smartdriveclient','smart')]:
 defs=sets['base']|sets[package]; java=[]; kt=[]
 for p in (root/mod/'src/main/java').rglob('*.java'):
  s=p.read_text(errors='replace');m=re.search(r'^\s*package\s+([\w.]+)\s*;',s,re.M)
  if m and re.search(r'\b(?:class|interface|enum|@interface)\s+'+re.escape(p.stem)+r'\b',s):java.append('L'+m[1].replace('.','/')+'/'+p.stem+';')
 # Kotlin includes many nested and top-level declarations; report file count,
 # not a naive one-to-one filename/class claim.
 kt=list((root/mod/'src/main/java').rglob('*.kt'))
 missing=sorted(set(java)-defs)
 report[mod]={'java_top_level_declared':len(set(java)),'java_missing':missing,'kotlin_source_files':len(kt)}
report['explicit_reflective_targets']={c: c in sets['base']|sets['smart']|sets['nav'] for c in ['Lch/deletescape/lawnchair/LauncherProvider;','Lcom/altabloh/app/TablohNavigationFeature;']}
print(json.dumps(report,ensure_ascii=False,indent=2))
if any(v.get('java_missing') for k,v in report.items() if k!='explicit_reflective_targets') or not all(report['explicit_reflective_targets'].values()):
 raise SystemExit('STOP: source class inventory mismatch')
