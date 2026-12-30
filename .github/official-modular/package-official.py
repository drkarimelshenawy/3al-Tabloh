#!/usr/bin/env python3
"""Extract and verify signed on-demand APKs, ABI-specific navigation, and catalogs."""
import sys,zipfile,pathlib,tempfile,subprocess,os,json,hashlib,re,shutil,argparse
parser=argparse.ArgumentParser()
for arg in ('apks','keystore','recipe','output'):parser.add_argument(arg,type=pathlib.Path)
version_group=parser.add_mutually_exclusive_group()
version_group.add_argument('--candidate-130',action='store_true',help='Local unsigned-distribution checkpoint only; no publication')
version_group.add_argument('--candidate-131',action='store_true',help='1.3.1 downloader hotfix candidate only; no publication')
parser.add_argument('--module',choices=('tabloh_smart','receipt_ocr','navigation'))
parser.add_argument('--revision',type=int)
parser.add_argument('--abi',choices=('arm64-v8a','armeabi-v7a','x86','x86_64'))
parser.add_argument('--base',type=pathlib.Path)
parser.add_argument('--base-sha256')
args=parser.parse_args();apks,ks,recipe,out=args.apks,args.keystore,args.recipe,args.output
if args.revision is not None:
 if not args.candidate_130 or not args.module or not 1<=args.revision<=2147483647 or not args.base or not args.base_sha256 or bool(args.abi)!=(args.module=='navigation'):parser.error('revision requires --candidate-130, module, original signed base/digest, and ABI for navigation only')
elif any((args.module,args.abi,args.base,args.base_sha256)):parser.error('revision options require --revision')
package='com.altabloh.app'; version,code=('1.3.1',1030100) if args.candidate_131 else ('1.3.0',1030000) if args.candidate_130 else ('1.2.9',1020900)
signer='d37d7e20cddce4324f0f6f5d88b0995773fbacf4f1d898351d06887e3194eda3'
buildtools=pathlib.Path(os.environ['ANDROID_HOME'])/'build-tools/36.0.0'
if args.revision is None:out.mkdir(parents=True,exist_ok=True)
host=out/'components'/'release'/f'v{code}'
def cmd(*a,capture=False):
 return subprocess.run([str(x) for x in a],check=True,text=True,capture_output=capture).stdout if capture else subprocess.run([str(x) for x in a],check=True)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def verify(p,split=None,abi=None,revision=0):
 # A feature's resource references may resolve only against the base APK; read its
 # binary manifest directly instead of requiring a standalone badging lookup.
 manifest=cmd(buildtools/'aapt','dump','xmltree',p,'AndroidManifest.xml',capture=True)
 assert re.search(r'(?m)^\s*A: package="'+re.escape(package)+r'"',manifest),manifest[:1800]
 version_code=re.search(r'(?m)^\s*A: android:versionCode\([^\n]*?\)=\(type 0x10\)(0x[0-9a-fA-F]+)',manifest)
 assert version_code and int(version_code.group(1),16)==code,manifest[:1800]
 assert not re.search(r'android:debuggable[^\n]*0xffffffff',manifest)
 if split:
  assert re.search(r'(?m)^\s*A: split="'+re.escape(split)+r'"',manifest),manifest[:1800]
  assert re.search(r'android:isFeatureSplit[^\n]*0xffffffff',manifest),manifest[:1800]
  rv=re.search(r'(?m)^\s*A: android:revisionCode\([^\n]*?\)=\(type 0x10\)(0x[0-9a-fA-F]+)',manifest)
  assert (int(rv.group(1),16) if rv else 0)==revision,'binary split revision mismatch'
  vn=re.search(r'android:versionName\([^\n]*?\)="([^"]+)"',manifest)
  if vn: assert vn.group(1)==version,manifest[:1800]
 else:
  info=cmd(buildtools/'aapt','dump','badging',p,capture=True)
  assert f"name='{package}'" in info and f"versionCode='{code}'" in info and f"versionName='{version}'" in info,info[:500]
  assert " split=" not in info.splitlines()[0] and 'application-debuggable' not in info
 cert=cmd(buildtools/'apksigner','verify','--verbose','--print-certs',p,capture=True)
 assert f'certificate SHA-256 digest: {signer}' in cert,cert
 assert 'Verified using v2 scheme (APK Signature Scheme v2): true' in cert
 assert 'Verified using v3 scheme (APK Signature Scheme v3): true' in cert
 cmd(buildtools/'zipalign','-c','-P','16','4',p)
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  libs={n.split('/')[1] for n in z.namelist() if n.startswith('lib/') and n.endswith('.so')}
  if abi:
   assert libs=={abi},(split,abi,libs)
   assert all(f.compress_type==zipfile.ZIP_DEFLATED for f in z.infolist() if f.filename.startswith('lib/') and f.filename.endswith('.so')), 'Uncompressed native libraries in direct-download navigation APK'
   assert p.stat().st_size<=25*1024*1024, ('Navigation exceeds Cloudflare Pages file limit',abi,p.stat().st_size)
  else:assert not libs,(split,libs)
 print('Verified',p.name,split or 'base',abi or '',p.stat().st_size,digest(p))
def strip_native(data, q, name):
 # AGP may leave third-party prebuilt ELF debug sections intact when its
 # automatic stripping tool is unavailable. Use the pinned NDK LLVM tools,
 # retain all dynamic imports/exports, and refuse an invalid ELF.
 binroot=pathlib.Path(os.environ['ANDROID_HOME'])/'ndk/27.3.13750724/toolchains/llvm/prebuilt/linux-x86_64/bin'
 p=q/pathlib.Path(name).name
 p.write_bytes(data)
 before=cmd(binroot/'llvm-readelf','--dyn-syms','--wide',p,capture=True)
 cmd(binroot/'llvm-strip','--strip-unneeded',p)
 after=cmd(binroot/'llvm-readelf','--dyn-syms','--wide',p,capture=True)
 assert before==after,('Native dynamic symbol table changed',name)
 stripped=p.read_bytes()
 assert stripped[:4]==b'\x7fELF' and len(stripped)<=len(data),(name,len(data),len(stripped))
 print('Native verified',name,len(data),'->',len(stripped),flush=True)
 return stripped
def sign(source,dest,abi=None):
 # Repack with original compression choices; in navigation retain only selected ABI.
 with tempfile.TemporaryDirectory() as td:
  q=pathlib.Path(td);unsigned=q/'unsigned.apk';aligned=q/'aligned.apk'
  with zipfile.ZipFile(source) as zin,zipfile.ZipFile(unsigned,'w') as zout:
   for f in zin.infolist():
    n=f.filename
    if n.startswith('META-INF/') and (n.upper().endswith(('.RSA','.DSA','.EC','.SF')) or n.upper()=='META-INF/MANIFEST.MF'):continue
    if abi and n.startswith('lib/') and n.split('/')[1]!=abi:continue
    data=zin.read(f)
    if abi and n.startswith('lib/') and n.endswith('.so'):data=strip_native(data,q,n)
    zout.writestr(f,data)
  cmd(buildtools/'zipalign','-P','16','-f','4',unsigned,aligned)
  dest.parent.mkdir(parents=True,exist_ok=True)
  cmd(buildtools/'apksigner','sign','--ks',ks,'--ks-key-alias',os.environ['KEY_ALIAS'],'--ks-pass','env:KS_PASS','--key-pass','env:KEY_PASS','--v2-signing-enabled','true','--v3-signing-enabled','true','--out',dest,aligned)
def get_master(z,mod,td):
 names=[n for n in z.namelist() if n=='splits/'+mod+'-master.apk']
 assert len(names)==1,(mod,[n for n in z.namelist() if mod in n][:30])
 p=td/(mod+'.apk');p.write_bytes(z.read(names[0]));return p
def catalog(p,mod,abi=None):
 obj={'schema':1,'package':package,'versionCode':code,'module':mod,'file':p.name,'bytes':p.stat().st_size,'sha256':digest(p)}
 if abi:obj['abi']=abi
 path=p.parent/'catalog.json';path.write_text(json.dumps(obj,separators=(',',':')))
 cmd('java',recipe/'OfficialCatalogSigner.java',ks,path,p.parent/'catalog.sig')
 # Local import option contains exactly the three authenticated objects.
 local=out/'local-imports';local.mkdir(exist_ok=True)
 with zipfile.ZipFile(local/(mod+('-'+abi if abi else '')+'.zip'),'w',zipfile.ZIP_DEFLATED) as z:
  for f in [path,p.parent/'catalog.sig',p]:z.write(f,f.name)
if args.revision is not None:
 if out.exists():raise SystemExit('Output must be a new staging directory')
 if digest(args.base)!=args.base_sha256:raise SystemExit('Original base digest mismatch')
 verify(args.base)
 cmd('java',recipe/'OfficialCatalogSigner.java',ks)
 with zipfile.ZipFile(apks) as z,tempfile.TemporaryDirectory() as temp:
  td=pathlib.Path(temp);src=get_master(z,args.module,td)
  dest=td/'signed'/f'{args.module}.apk';sign(src,dest,args.abi);verify(dest,args.module,args.abi,args.revision)
  cmd(sys.executable,recipe/'export-component-revision.py',args.base,dest,args.module,code,args.revision,ks,out,'--expected-base-sha256',args.base_sha256,*(['--abi',args.abi] if args.abi else []))
 sys.exit(0)
with zipfile.ZipFile(apks) as z,tempfile.TemporaryDirectory() as td:
 td=pathlib.Path(td)
 base=get_master(z,'base',td)
 smart_master=get_master(z,'tabloh_smart',td)
 cmd(sys.executable,recipe/'verify-smart-linkage.py',base,smart_master)
 # No language/density/config splits can be necessary for this independently installed base.
 assert not any(n.startswith('splits/base-') and n!='splits/base-master.apk' for n in z.namelist()),'unexpected required base config split'
 apk=out/f'3al-Tabloh-{version}.apk';sign(base,apk);verify(apk)
 manifest=cmd(buildtools/'aapt','dump','xmltree',apk,'AndroidManifest.xml',capture=True)
 assert not re.search(r'isSplitRequired[^\n]*0xffffffff',manifest),'base requires split installation'
 assert not re.search(r'android:extractNativeLibs[^\n]*\(type 0x12\)0x0(?:\s|$)',manifest),'base blocks compressed native library extraction'
 for mod in ['receipt_ocr','tabloh_smart','navigation']:
  assert not any(n.startswith('splits/'+mod+'-') and n!='splits/'+mod+'-master.apk' for n in z.namelist()),'unexpected feature config split: '+mod
  src=get_master(z,mod,td)
  if mod=='navigation':
   for abi in ['arm64-v8a','armeabi-v7a','x86','x86_64']:
    dest=host/mod/abi/'navigation.apk';sign(src,dest,abi);verify(dest,mod,abi);catalog(dest,mod,abi)
  else:
   dest=host/mod/(mod+'.apk');sign(src,dest);verify(dest,mod);catalog(dest,mod)
assert len(list(host.rglob('catalog.json')))==6
with zipfile.ZipFile(out/f'3al-Tabloh-{version}-components-host.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in sorted(host.rglob('*')):
  if f.is_file():z.write(f,f.relative_to(out/'components'))
(out/'SHA256SUMS.txt').write_text('\n'.join(digest(p)+'  '+str(p.relative_to(out)) for p in sorted(out.rglob('*')) if p.is_file())+'\n')
