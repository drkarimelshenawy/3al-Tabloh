# 1.3.0 independent packages — atomic updater and launcher checkpoint

Development only. Parent dbd1b7af83b69ca2e0a710a03d8bacfe64f099ff. No production release, no Actions.
This is an incremental opt-in patch on prepared candidate source. No existing
official 1.2.9 preparation path is changed. The new source version is 1.3.0 / 1030000;
the release has not been built or signed.

## Implemented source paths

* AppCore keeps its existing published release verification, exact signer, APK
  digest, version and policy checks. The native installer now snapshots installed
  module IDs and revisions; unknown/duplicate/malformed splits fail closed.
  It fetches only the installed modules from the target versionCode GitHub
  Tabloh-Components release using the existing signed catalog/size/hash/ABI
  path. A target update catalog can select a positive revision; a 404 alone
  permits baseline lookup. No older-version split is reused.
* Stages all files before creation of a single PackageInstaller MODE_FULL_INSTALL
  session, checks current module snapshot again and writes base + all required
  APKs. Android verifies actual package/version/signer and requests consent.
  Shared process lock and outstanding-session check prevent simultaneous feature
  installation. Private data is not cleared/uninstalled. Cancellation/failure
  is reconciled against actual installed version and exact module/revision set.
  The explicit receiver is non-exported. A persisted journal distinguishes
  pending, confirmation, installed, unchanged and unconfirmed, and the Core
  update dialog allows resuming or cancelling a pending session.
* The existing single HOME alias and old shortcut routes survive. Smart
  discovers extension Activities declared in its own installed signed manifest,
  with id, API contract=1, non-exported, enabled, same package/process,
  class namespace com.altabloh.app.smart.launchers., and splitName on API26+.
  On API24/25 the field is unavailable; signed package and namespace are the
  remaining checks. Duplicate IDs are omitted; old Smart Home & Smart Drive
  stay available and cannot be overridden. Smart settings offer discovered
  launchers as Home target; Download Center lists detected launchers and opens
  by ID. No arbitrary URL/class from JS/dynamic DEX. New extensions must call
  SmartLauncherRegistry.markReady(Activity,id) only after usable startup.
* Launch marker persisted with build/revision/unique process token. An
  interrupted extension startup in a previous process disables that extension
  revision and preserves data and default preference; HOME falls back to the
  existing Smart Home. Higher revision or new Core can retry. This is a startup
  safety guard, not a general app-health watchdog. Broken installed optional
  components can stage signed recovery, import it, or remove only that split.
  Post-install bad binary recovery uses a new higher signed revision carrying
  known-good code rebuilt against the same Core. Automatic downgrade/OS rollback
  and arbitrary data migrations are not promised.
* Opt-in prep/build helpers synchronize 1.3.0 / 1030000 and support separately
  staging one signed revision. Baseline packaging verifies zero split revision.
  Existing official signer verification and byte-level validation remain. The
  old defaults of packaging scripts remain 1.2.9. No signing secrets stored.

## Local preparation

Restore GitHub archive and run the previous official prepare-launch-candidate.py
with its original authorized config. On a fresh prepared source run:

    python3 .github/official-modular/prepare-component-atomic-130.py SOURCE

This applies both patches; set --module tabloh_smart --revision 1 --lab-launcher
on a separate fresh build ONLY for the QA fixture. It is not in default source.
Build app bundle and generate APK archive with existing offline/official recipe
and tools. To stage baseline use package-official.py APKS KEYSTORE RECIPE OUT
--candidate-130, then verify-release-contents.py SOURCE OUT --candidate-130.
For a revision use package-official.py APKS KEYSTORE RECIPE NEW_OUT
--candidate-130 --module tabloh_smart --revision 1 --base ORIGINAL_BASE_APK
--base-sha256 ORIGINAL_BASE_DIGEST. Navigation additionally requires --abi.
This signs a selected feature locally and invokes the prior signed revision
exporter. It never uploads. Exact base/resource and runtime compatibility still
requires device acceptance. Never release the lab fixture.
AppCore/Tabloh-Components production repositories were not changed; deployment
uses their existing contract, with target tag v1030000 staged before AppCore is
allowed to announce the new Core. Same-build revision uses immutable rN APK.

## Results actually run

- 39 Node targeted tests, all passed: component manager, boundaries, OCR,
  Smart existing HOME/task integration, new extension UI fixture, broken
  component recovery (native mocked/static boundaries, not Android installs).
- 12 standalone Java previous release-host and revision-policy checks passed.
- 14 standalone Java new Core plan/result and launcher-contract checks passed.
- 7 Python exporter and 7 Python lab Core plan tests passed.
- Both patches replayed on the tracked source checkpoint with optional lab
  manifest and class; confirmed version 1.3.0 and revision 1.
- Gradle wrapper was invoked; direct command had no executable permission,
  fixed by invoking bash gradlew. Actual download of Gradle 8.14.3 failed
  with java.net.SocketException: Network is unreachable. No Android SDK,
  adb, emulator, or authorized official signing material available here.
  Android-specific code has not been compiled, APK not built/signed,
  and no physical installation occurred. Java tests only compile pure policies.
  Do not promote until Android build and device matrix pass.

## Device acceptance gates and initial migration

1. Old 1.2.9 has the *old* single-APK AppCore installer. It cannot gain the new
   atomic behavior retroactively. One-time migration retaining installed modules
   requires a matching signed 1.3.0 base plus the exact selected new-build
   modules through trusted multi-APK installation (previous lab planner and adb
   install-multiple -r), or a separately tested bootstrap installer. We do not
   claim an automatic in-app preservation path from the already-installed old
   APK. Once patched Core is installed updates use the new path. Do not
   recommend uninstalling 1.2.9. User-friendly migration still needs device
   acceptance/packaging; no bootstrap APK built.
2. Seed real data, shortcuts, license, downloaded map assets. Verify version,
   signer, package IDs and digests before/after each split update and Core
   update, test all supported ABIs, API24/28/31/36, cancellation, corrupt or
   missing target, revoked release, process kill, low storage, no internet,
   installer background confirmation and pending session retry. Older splits
   must be replaced with matching new-build APKs; they cannot survive across
   versionCode as unchanged binaries.
3. Install baseline Smart; replace only its split with QA fixture revision and
   check list, default HOME, launch, cancel before markReady/kill the process,
   restart and verify fallback. Verify Core/OCR/Navigation file digests remain
   unchanged. Test corrected higher revision and legacy shortcuts. Remove QA
   fixture from any real release.
4. Core/feature compatibility, full Android compile and signing, data
   preservation and post-install functionality are still unverified.
