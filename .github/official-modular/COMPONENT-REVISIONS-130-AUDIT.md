# Independent component updates — 1.3.0 development checkpoint

**Not a production release. Do not merge or publish before the device gates below.**
Reviewed candidate: fix/official-launch-candidate-1020900 @ 466060139e8965308433c391e5b47ed50ff4085c.
Source archive SHA-256 f19753fdc93d96e308b23eec0c8aa07cdb1832b08d1d280c4969750aaef0.
AppCore feat/appcore-licensing @ b5b841564cb3044ae64397f1a5f7699349cdd795;
Tabloh-Components main @ 93236eaebf646dd82366d444f6e4d57129f79778.

## Boundaries in restored and prepared source

* Three actual Android dynamic features: tabloh_smart, receipt_ocr, navigation.
  Navigation combines renderer and routing, with four native ABI variants.
  Smart and OCR are shared across ABIs. The remaining libraries are not additional dynamic features.
* SmartModule, SmartHomeEntryMode, SmartLauncherProviderProxy and bridge registration are
  fixed in Core. SmartModeActivity is in Smart. New in-feature launcher designs may
  reuse the stable host and services; a new externally visible entry/bridge must be
  checked against Core and the manifest. This patch does not add a launcher registry.
* OCR lazy loads Tesseract and language assets from its split; receipt workflow and
  bridge remain in Core. Navigation loads its feature contract from Core;
  map/routing cannot be independently replaced as separate engine APKs today.
* TripDataInstaller/TripPackageStore manage offline data, distinct from APKs.
  Vehicle assets use tabloh-asset-manager.js version, minimum app version, SHA-256,
  staged verified blobs, and pause/retry. The catalog is not a general externally
  signed executable-component registry. The vehicle asset hosting payloads were
  not present in this source-only archive; no live vehicle delivery test completed.
* AppCore release-policy-v2 and TablohAppCorePlugin verify Core version, APK digest,
  official signer and published release. The actual installer opens one APK;
  AppCore does not record a split replacement plan. Tabloh-Components delivers
  files by exact versionCode tag. Verified repository source/tags, not release asset bytes.

## Same-build revision protocol (opt-in patch)

Keep schema 1, exact version/ABI and old filenames for old Core clients. Schema 2
adds positive integer revision, signed by the official RSA cert; all existing
identity/size/hash checks remain. New clients query module-specific
PREFIX.update.catalog.json and PREFIX.update.catalog.sig; only a missing update
catalog (HTTP 404) permits the old baseline lookup. Authentication or missing
signature errors fail closed. Payload PREFIX.rN.apk is immutable. A signature/
catalog publication race causes temporary verification failure, never acceptance
of an unsigned APK; publish the payload first and the catalog pair last.
Local ZIP uses catalog.json, catalog.sig and MODULE.apk as before.
Read actual splitRevisionCodes from PackageManager; scope the high-water mark to
build/module/ABI; refuse downgrade and same-revision replacement; retry permitted
when the split is absent and the revision meets the floor. Android consent and
MODE_INHERIT_EXISTING retain the base and other splits. Completion checks actual
installed revision; failure/cancellation does not uninstall the old split.
No data clear/uninstall is introduced. Functional rollback after successful bad
code requires a new higher signed revision with the previous known-good code;
automatic health-based rollback is not implemented. Keep previous artifacts.
Explicit removal remains possible. Cache files are non-authoritative.
This is not an independent package system across Android versionCode changes.

Apply the patch *after* prepare-launch-candidate.py to a clean restored
candidate (the official 1.2.9 preparation and original releases are untouched):

    python3 .github/official-modular/prepare-component-revisions-130.py /path/to/prepared/source

For a specific feature revision, apply on a fresh prepared build with the same
base versionCode and add --module tabloh_smart --revision 1. The manifest
revision is a request: the actual final APK must contain it after AGP/bundletool.
Use the existing APK signing process with the original key locally; the new
exporter validates the already signed APK, exact base digest, package, split,
version, actual revision, ABI, cert, zip alignment, size, and produces a signed
catalog + offline import. It never publishes. Smart linkage verification uses
the existing base/feature check. Build-time compatibility may still require
checking resource IDs, native contracts, R8 mappings and complete on-device
behavior. Do not use this exporter to publish a feature built against an
unrelated base just because the versionCode happens to match.

## Core update direction and alternatives

Android requires same package, versionCode, and signing lineage among APKs in
one split install. For a higher Core versionCode, exact old splits cannot be
inherited. Safe next step for existing architecture: resolve only previously
installed module IDs and selected ABI, verify every new-build artifact and the
AppCore base, stage all in one PackageInstaller full install session, and abort
without changes if any is unavailable. Preserve private data by upgrading
com.altabloh.app under original signer, not uninstalling. Rebuild only the
necessary new-build split wrappers, though APKs must be downloaded again. A lab-only plan-core-split-update.py preflight now verifies signed APK identities and the exact installed module set and emits a single adb install-multiple command; it never executes it. This
atomic Core path is NOT implemented in the mobile app by this checkpoint.

True bidirectional binary independence requires companion APKs with separate
package IDs, a versioned interface, explicit signature-checked IPC, independent
updates, and a tested data/settings migration; the host needs a one-time
transition. It is a different architecture, not a setting of Split APK. For
trusted non-executable resources keep the current data delivery mechanism.
Avoid dynamic DEX/native code downloaded into writable storage.

## Actual tests, limits, release gates

* Node component boundary/manager/OCR targeted tests: 25 passed, 0 failed
  (native bridge mocks for UI behavior, not device installs).
* Standalone Java URL/redirect/ABI and revision-policy checks: 12 passed.
* Python exporter manifest validation: 7 passed (synthetic aapt outputs).
* Python Core upgrade plan: 7 passed (synthetic metadata, including rejection of old build/ABI and missing splits).
* Additional vehicle suite could not complete: missing hosted BIN fixture
  (not evidence of working live vehicle download).
* No Android SDK, adb, emulator/device or original official signing key was
  available in this workspace. No Android APK was compiled/signed/installed.
  No production publish, GitHub Actions or AppCore release modification.
* The build remains at 1020900 in the prepared development source. A final
  approved 1.3.0 build/version change must synchronize ComponentPackage.VERSION,
  Gradle and baseline catalogs. No version or release has been claimed here.
* Required Android acceptance before approval: install 1.2.9 same signer, seed
  OCR records, Smart settings, shortcuts, saved map data and license; upgrade to
  a signed 1.3.0 test Core; install each split; update Smart only, OCR only and
  navigation per ABI; verify installed APK digests for other splits and Core,
  retained data, process restarts, cancellation, bad signer/hash/ABI/build,
  offline import and forward recovery. Repeat core-only update direction using
  a staged matching full set after the atomic updater is implemented.
  Test API 24 / 28 / 31 / 36 and all supported ABIs. No go until those pass.
