#!/usr/bin/env python3
"""Generate an optional AppCore release plan for an already verified candidate.
Does not write Firestore, upload assets, or issue push notifications.
The future publisher must reread the live revision, verify the public APK
and all 18 signed split assets, then publish using authorized AppCore UI/API.
"""
import hashlib, json, pathlib, sys
if len(sys.argv)!=2: raise SystemExit("usage: create-appcore-release-plan.py VERIFIED_RELEASE_DIR")
root=pathlib.Path(sys.argv[1])
apk=root/'3al-Tabloh-1.2.9.apk'
assert apk.is_file() and apk.stat().st_size>0
report=json.loads((root/'RELEASE-CONTENT-AUDIT.json').read_text())
assert len(report['modules'])==6 and all(not m['unresolved_internal'] and not m['duplicate_definitions'] and not m['definite_missing_members'] for m in report['modules'].values()),'module gate failed'
assert (root/'SOURCE-COMMIT.txt').is_file()
# Signer checked by package-official.py using apksigner; separately verify
# signed APK again before any external publication.
sha=hashlib.sha256(apk.read_bytes()).hexdigest()
signer='d37d7e20cddce4324f0f6f5d88b0995773fbacf4f1d898351d06887e3194eda3'
obj={'schemaVersion':2,'projectId':'altabloh','platform':'android','channel':'production','state':'published','versionName':'1.2.9','versionCode':1020900,'availableAt':0,'mandatoryAt':0,'minimumVersion':0,'mode':'optional','stopped':False,'sha256':sha,'signerSha256':signer,'size':apk.stat().st_size,'url':f'https://github.com/drkarimelshenawy/AppCore/releases/download/appcore-altabloh-{sha}/signed.apk'}
# Intentionally not a live Firestore document. Revision is assigned at
# publication only, using the actual current production revision plus one.
(root/'APPCORE-OPTIONAL-RELEASE-PLAN.json').write_text(json.dumps({'publication':'NOT_PUBLISHED','componentReleaseTag':'v1020900','componentAssetCount':18,'sourceCommit':(root/'SOURCE-COMMIT.txt').read_text().strip(),'releasePlan':obj,'requiredBeforePublication':['verify public 18 component assets against signed catalogs','verify public APK bytes and permanent signer','read latest production revision and use AppCore authorized publication flow','confirm optional rollout; no broadcast; keep old Cloudflare paths']},indent=2)+'\n')
print('Created non-publishing AppCore plan for exact verified candidate APK.')
