# AppCore SIMPLE V2 — implementation checkpoint
Date: 2026-12-01
Branch: feat/appcore-simple-v2-20261201
Base for this batch: 2fdefe798ee7c32c6c797180823a42a0e7042d28
AppCore rules inspected: feat/appcore-simple at 6a4541224d432c6d0ec6201edb24d5cfc9de5c7a.

## Landed
- ca8a3ac5225d2f024314dcd7ab15b57932d94e65: existing Android update-check UI reads simpleReleases/altabloh_android_production first; stopped, future, equal or older releases do not offer an update. Legacy lookup only on an explicit 404; other failures do not bypass the V2 policy. Pilot fixture lookup remains separate.
- 5326c56ab1791f4fa6cf3581152c0469396787f0: 15 regression fixtures added. The extracted policy reader passed 15/15 in local Node with mocked responses. Full repository suite and native build not run; no live Firestore requests were made by these tests.
- Only optional manual APK link is supported here. Hash and signer metadata are validated for shape, not checked against downloaded bytes or installed signer. Do not claim Smart Update V2 download/install completion.

## Next implementation checkpoint
1. Implement native resumable download, byte progress, size/SHA-256/package/version/signer verification, stop-policy recheck and explicit installer consent; wire to existing settings UI.
2. Existing Android AppCoreRegistry defaults to opt-in; adapt automatic registration while preserving explicit opt-out/deletion and updating privacy disclosure. Current server registeredDevices rules permit Android only; Web independent registration requires compatible server contract. Do not invent production schema or claim automatic registration verified.
3. Broadcast/version-targeted delivery: existing Android subscribes to test topic; Web push currently uses a separate consent-bound anonymous subscription. Implement and test agreed server/client contract; do not mark trusted capability verified without acceptance.
4. Verify maintenance, bulletins, Web update marker/activation, Google sign-in (native currently explicitly unsupported), synchronization and regression. Preserve local data and signing identity.
5. Build and verify on actual handset; no merge, production release/policy, billing change, or live send.

Container cannot resolve github.com for cloning; GitHub connector read/write worked. Prior CI billing blocker not revalidated. Continue from latest HEAD, not this checkpoint's base.
