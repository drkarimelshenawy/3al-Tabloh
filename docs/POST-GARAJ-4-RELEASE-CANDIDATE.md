# 1.0.4.0 candidate
Source baseline 2b4649de5e53725ca5a0ca081a1726b9e8d2ef4c passed 328/328 tests in Termux. Current release candidate requires a fresh build/test; no device or native compilation evidence.
- Reconcile KGM aliases; add 27 distinct model labels based on manufacturer sources. 3 Commons reference links, not local photos.
- Add 15 original SVG icon extensions and integrate existing GARAJ icons into nav, fuel, notifications, settings and standalone nav. Not a full redesign of every content panel.
- WorkManager operations use serialized executor and await enqueue/cancel confirmation; show actual pending/last-run; safely fall back to legacy 48 reminders if the new queue can be cleared. Native delivery remains opt-in.
- Version name 1.0.4.0; versionCode 1000400; app ID com.altabloh.app; original signing certificate expected d37d7e20cddce4324f0f6f5d88b0995773fbacf4f1d898351d06887e3194eda3.
- Termux script builds debug APK, signs with existing local PKCS12 key and verifies signature and identity. No secret is stored in Git.
- 175 missing logos and remaining model imagery still require exact-match sourcing and rights review. Physical OBD and reminder delivery checks remain external.
