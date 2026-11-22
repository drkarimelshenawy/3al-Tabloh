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
