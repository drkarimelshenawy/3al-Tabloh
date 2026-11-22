# ع التابلوه 4 — Android stabilization audit

Date: 2026-11-22 (Africa/Cairo).
Branch: fix/v4-android-foundation-regressions-20261122.
State: Android Debug preview; not a production/OBD/Android Auto certified release.

## Fixed in source

1. Native backup file output: former browser blob downloads did not guarantee Android WebView saved data. Plain JSON, password-encrypted JSON, and encrypted device-transfer exports now invoke Capacitor Filesystem + Share plugins from a private app cache. The hosted Web/PWA continues using regular downloads.
2. No fake "saved" claims: share chooser success is NOT proof of successful save. The UI asks the user to choose and verify a destination. Native export rejects invalid filenames, oversized content (64 MiB text max), unavailable plugins and failed shares; temporary files are deleted on error, after a delay, or when the app starts again.
3. Hardware Back respects unsaved operations, dialogs and overlays and remains within in-app hash routes, not untrusted WebView history.
4. Android version fields now derive from package.json: versionName 0.9.10.1, versionCode 91001; no unrelated default 1.0.
5. Android automatic OS backup is disabled with explicit cloud and device-transfer extraction exclusions. Because this is a local-data app, the user must manually export a password-encrypted backup for safe migration; this policy must be validated on devices.
6. Android Lint and API 35 emulator cold launch/Back/offline smoke were added to CI.

## First successful regression proof

Run: https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/44964076304
89 web tests, 8 Android native-bundle contract tests, and Chromium UI smoke including plain/encrypted share mocks passed with zero failures.
Sample vehicle was retained in IndexedDB after reload; 320/390/800x480 layouts had no horizontal overflow.
Built debug APK SHA-256: 3a86d77f8ab3faf2e6e65099976d7353c6b7348e444823bd7602a6d4523a69e9.

New final build/version/privacy/Lint CI: https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/44964527844
Emulator CI: https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/44964574346
Do not declare these successes until their conclusion is success.

## Not completed or certified

- Manual export/import in the real Android Save to Files picker, including PDF/CSV, large attachments and update preservation.
- Fixed permanent release signing identity and verified update of existing installations with actual data; no production deployment or merges.
- On-device native Google sign-in, system notifications, offline trip background services.
- Physical Bluetooth Classic/BLE/USB OBD devices and cars; Android Auto is a different target from generic car Android displays.
- Full implementation of motorcycle support, Egypt car news/prices/comparisons, verified fuel-price feeds, WhatsApp and permitted speed/radar notifications.
- Performance/battery measurements on real Android hardware and complete Android file chooser tests.

Release gate: preserve the main/production Web/PWA and IndexedDB v6. Keep PR draft and implement future domain modules with explicit migration safety and tests.

## Final verified APK and environment checks (22 November 2026)

- **Android APK and Lint CI successful:** https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/44964527844 . This is source commit `c1281ca6eff6971815a6b3af6ef3bc31a5d2a70b`; subsequent changes to emulator-smoke script/docs do not change APK application source.
- APK SHA-256: `32c2e07130da0eda42b2ce99a6f58882126eb55dbc8323bc4c30d0d002c5c186`, 6,420,692 bytes.
- App packaged three actual native plugins: Capacitor App, Filesystem and Share. Packaged launch logo and adaptive icon verified.
- CI: 89 web tests passed; 8 Android contract tests passed (native-generated tests skipped only in web-only stage); Chromium mobile mocked backup, encrypted backup, IndexedDB persistence, 320/390/800x480 all passed. Android Lint task passed; the inherited Cordova plugin baseline filtered 6 known issues (not a blanket 'zero warnings' claim).
- **Android emulator first pass successful:** https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/44964574346 . Android API35 emulator installed the APK with `versionName=0.9.10.1`, `versionCode=91001`, cold-started and reopened the activity after Back and with Wi-Fi disabled; no crash buffer entry. Screenshots are in `3al-tabloh-emulator-smoke` artifact. This does NOT certify functional onboarding or actual files sharing.
- **Unresolved UX/boot investigation:** First emulator screenshots still show HTML splash after about 10-12 seconds of startup. This might be an emulator timing/UI issue or stalled rendering, and cannot be reported as successful transition to onboarding. Follow-up emulator diagnostic run https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/44965858082 gathers late screenshot, UI hierarchy and WebView logs, with timeouts. No root cause/repair validated until reviewed.

**Release verdict:** `CODE_COMPLETE_NEEDS_DEVICE_QA` with a pending onboarding-transition investigation; no merge or public release, and no assertion that OBD/Bluetooth/Android Auto are functional.
