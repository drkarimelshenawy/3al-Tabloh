# AppCore SIMPLE V2 — implementation checkpoint
Date: 2026-12-01
Branch: feat/appcore-simple-v2-20261201
Base for this batch: 2fdefe798ee7c32c6c797180823a42a0e7042d28
AppCore rules inspected: feat/appcore-simple at 6a4541224d432c6d0ec6201edb24d5cfc9de5c7a.

## Landed
- ca8a3ac5225d2f024314dcd7ab15b57932d94e65: existing Android update-check UI reads simpleReleases/altabloh_android_production first; stopped, future, equal or older releases do not offer an update. Legacy lookup only on an explicit 404; other failures do not bypass the V2 policy. Pilot fixture lookup remains separate.
- 5326c56ab1791f4fa6cf3581152c0469396787f0: 15 regression fixtures added. The 15 policy fixtures were subsequently executed successfully in Node during the download-engine batch; exact Git blob hashes matched the remote source and tests. Full repository suite and native build not run; no live Firestore requests were made by these tests.
- Only optional manual APK link is supported here. Hash and signer metadata are validated for shape, not checked against downloaded bytes or installed signer. Do not claim Smart Update V2 download/install completion.

## Next implementation checkpoint
1. Finish native installer handoff with explicit user consent and a fresh policy and integrity check; then perform actual signed Android build and device verification. Transfer engine and progress UI have been implemented below.
2. Existing Android AppCoreRegistry defaults to opt-in; adapt automatic registration while preserving explicit opt-out/deletion and updating privacy disclosure. Current server registeredDevices rules permit Android only; Web independent registration requires compatible server contract. Do not invent production schema or claim automatic registration verified.
3. Broadcast/version-targeted delivery: existing Android subscribes to test topic; Web push currently uses a separate consent-bound anonymous subscription. Implement and test agreed server/client contract; do not mark trusted capability verified without acceptance.
4. Verify maintenance, bulletins, Web update marker/activation, Google sign-in (native currently explicitly unsupported), synchronization and regression. Preserve local data and signing identity.
5. Build and verify on actual handset; no merge, production release/policy, billing change, or live send.

Container cannot resolve github.com for cloning; GitHub connector read/write worked. Prior CI billing blocker not revalidated. Continue from latest HEAD, not this checkpoint's base.

## Download engine checkpoint — 2026-12-01
- 10f58e02: bounded private-cache APK download, allow-listed HTTPS redirects, strict Content-Range, resume and SHA-256.
- b2e8ed7e: include source in generated Android project.
- 9a8e83e7: native bridge checks installed signer, archive package/version/signer/size/digest, emits byte progress. Android API code not compiled or device-tested here.
- 2ca930bc: recheck same V2 release before and after native transfer; reject stopped, absent or changed policy; remove event listener.
- e1fc869d / f53d22bd: settings progress UI and matching generated bundle. Explicitly says installation unavailable; no installer permission or production distribution change.
- d6938848 / 889191d8: executable JVM and Node tests persisted.
- Local verification: 15/15 Java checks and 21/21 Node policy/bridge mock tests, with identical Git blob hashes for five tested source/test files. No live download, SDK build, Android package parsing, installer or device verification performed.
- Reproduce Java: javac -d /tmp/tabloh-qa src/native/android/AppCoreApkTransfer.java tests/java/AppCoreApkTransferTest.java && java -cp /tmp/tabloh-qa com.altabloh.app.AppCoreApkTransferTest
- Reproduce Node: node --test tests/appcore-simple-release.test.mjs tests/appcore-native-download.test.mjs
- DNS prevents cloning in this environment; Android SDK not found. Continue from latest HEAD. Do not claim full Smart Update V2 acceptance.
