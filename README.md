# 3al-Tabloh — modular source checkpoint 1020420

هذه نقطة حفظ مستقلة للسورس المحلي، وليست إصدار إنتاج أو دمجًا في الفرع الأساسي.

- Base app: 25,903,069 bytes; one APK across supported architectures.
- Tabloh Smart: 4,162,800 bytes; Smart Home and Smart Drive share the feature.
- OCR: 4,245,260 bytes; recognition bug deferred.
- Navigation: four native ABI variants selected automatically (ARM32, ARM64, x86, x86_64).
- Offline regional data and the vehicle library stay separate.

The checkpoint contains complete application source as it existed in the locally built QA archive, including the optional feature modules and the vehicle delivery/reference assets, except public-backup exclusions listed below. The package was split into small Git blobs to preserve it via the repository's authenticated API without running CI. The verified manifest records the exact archive SHA-256 and every part.

## Restore source

Clone this branch, then run:

```sh
python3 restore.py restored-1020420
cd restored-1020420/source
```

The script validates every part and the complete archive, then extracts the project. It never overwrites existing project paths. Retain original existing branches; this is a **backup checkpoint branch**, not a merge-ready development branch. To continue development, restore the source to a working checkout and create a separate normal source commit.

## Build and verification status

Local build and QA signing succeeded, targeted Android Robolectric 11/11, module JVM 14/14, selected Smart/component Node 256/261 (five historical missing-source files), and bundletool validation passed. Physical Android install, download, removal, launcher behaviour and OCR recognition still require further verification. No deployment performed. No GitHub Actions requested.

Public-backup exclusions: private Google Services configuration, signing keys/credentials, historical evidence and diagnostic logs, original signed APK binaries. The complete original archive and signed QA files are retained in the owner's private library. Restore the private Google Services configuration separately when needed; never commit private signing keys. The extant public app's web configuration is unchanged.
