# AppCore SIMPLE V2 — implementation checkpoint
Date: 2026-12-01
Branch: feat/appcore-simple-v2-20261201
Base for this batch: 2fdefe798ee7c32c6c797180823a42a0e7042d28
AppCore rules inspected: feat/appcore-simple at 6a4541224d432c6d0ec6201edb24d5cfc9de5c7a.

## Landed
- ca8a3ac5225d2f024314dcd7ab15b57932d94e65: existing Android update-check UI reads simpleReleases/altabloh_android_production first; stopped, future, equal or older releases do not offer an update. Legacy lookup only on an explicit 404; other failures do not bypass the V2 policy. Pilot fixture lookup remains separate.
- 5326c56ab1791f4fa6cf3581152c0469396787f0: 15 regression fixtures added. The 15 policy fixtures were subsequently executed successfully in Node during the download-engine batch; exact Git blob hashes matched the remote source and tests. Full repository suite and native build not run; no live Firestore requests were made by these tests.
- Only optional manual APK link is supported here. Hash and signer metadata are validated for shape, not checked against downloaded bytes or installed signer. Do not claim Smart Update V2 download/install completion.

## Previous checkpoint (superseded by subsequent entries)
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

## Installer, registration, maintenance and Android notification checkpoint — 2026-12-01
- 3ff08c1d / ac1bc6f8 / 3eaf8a6a / 81aa1bbd: native installer handoff, isolated cache-only FileProvider, explicit Android permission/confirmation, installed signer and downloaded package verification, fresh server policy before installer. This batch also enforces the same native server policy before and after download (including direct bridge calls). No installation success is inferred from opening the installer.
- 0eed3767: 10/10 Node installer bridge mock tests passed; exact source and test Git blob hashes matched local Node files.
- 26644492 / 065cad88 / 8e8fed7d: Android anonymous registration defaults enabled, explicit recorded false remains disabled, pending deletion retries while foreground; no dependency on notification permission. Existing installations that have never recorded a registration choice now default enabled; bilingual privacy disclosure was updated, not published.
- AppCore companion branch feat/altabloh-simple-v2-contract-20261201 at e1fa509a8fc7cd5748072763c675f666c120f3aa (base feat/appcore-simple at 6a4541224d432c6d0ec6201edb24d5cfc9de5c7a): isolated Web registry rule extension for altabloh only; immutable platform and monotonic version with immediate upgrade refresh. Emulator regression test added but not run. No rules deployed.
- 683ba52b / bffc9ead: Web auto-registration, isolated anonymous auth shared with optional Web push, explicit opt-out/delete, durable throttling and online retry. 10/10 Node state-machine tests passed with injected dependencies; 3 additional shared-auth mock checks passed. Actual Firebase auth/rules acceptance not tested. Source/test blob hashes matched. Generated app.js was checked byte-for-byte against all nine source fragments at bffc9ead.
- dbcc0eb2: nonblocking maintenance notice in the shared app shell with localized text, expiry handling and no local-data gate. 3/3 mock DOM tests passed.
- b1b8384a: Android consent-bound general/current-version FCM topic management using AppCore broadcast-contract.mjs exact names; cleanup of previous versions and explicit disable. 15/15 pure Java topic-contract checks passed. Actual SDK subscription, notification permission, version transition and delivery not tested. Old version subscriptions may still exist until network reconciliation; trusted capability must remain unverified.
- New focused test total: 38 passed (10 installer + 10 Web registry + 3 maintenance + 15 Java topics), plus 3 shared-auth mock checks. Eight tested source/test blob hashes matched remote exactly. No emulator, signed Android build, live download, notification send, Firebase rules deployment or phone acceptance. Later small commits carry [skip ci]; do not start heavy Actions until a coherent verification batch.
- This checkpoint includes the native download policy hardening in the same commit. Android SDK remains unavailable; git clone DNS failure reproduced in this environment.

## Next executable backlog (not accepted yet)
1. Individual Android notifications: existing AppCore operationsNotifications only supports test topic; add compatible owner-only targeted token registration and dispatch without tying automatic registry to notification permission. Web individual existing subscription contract needs end-to-end verification. Web general/version notifications require a trusted token-to-topic or token-targeted server path, since Web FCM SDK cannot subscribe to topics directly. Preserve AppCore trusted capability gate. No real sends until test target approved.
2. Complete Web update policy and safe waiting-worker activation tied to published version marker, with stopped policy and unsaved work guards. Existing PWA waiting-worker prompt is still legacy; no production deployment.
3. Confirm existing internal bulletins and remote maintenance end-to-end for both platforms. Do not mark owner-side verified capabilities before actual tests.
4. Review Google native login and OAuth, Web account/token binding, Drive backups/restore/sync and two-device conflicts. Android Google login is still explicitly unsupported in existing UI. No credentials or production data changes.
5. Run AppCore emulator rules, full JS regression, Android SDK build/lint/unit tests, original-signed handset upgrade and device tests. No merge PR #52 or release without approval. Keep the two integration branches isolated and compare latest upstream before further changes.
