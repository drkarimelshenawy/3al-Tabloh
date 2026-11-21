# ع التابلوه — Android-first Capacitor bootstrap

## Status and safety

This is an **experimental Android bootstrap** sourced from the existing Web/PWA codebase.
It is not a certified Android release, a production deployment, a working OBD/ELM327 transport,
or evidence of validated migration. Do not replace a data-bearing production installation with
this unsigned-release/debug prototype.

- Base branch: `feat/3al-secure-restore-v09101-20261121` (v0.9.10.1 work).
- Android work branch: `feat/android-capacitor-bootstrap-20261122`.
- Uses Capacitor **8.6.2**, Android platform target SDK **36** and Java **21**.
- Provisional Android application ID: `com.drkarimelshenawy.altabloh` (confirm before release).
- `main`, Firebase production, existing web deploy workflow, existing IndexedDB v6 schema,
  backups, and web application assets are **not** migrated or replaced by this change.
- No Bluetooth, USB, location, camera, or foreground-service permissions were added.
- The Android build bundles local HTML/CSS/JavaScript rather than remote-loading the site.
- Native distribution uses APK/AAB updates, *not* the PWA service-worker reload cycle.

## Source sharing

Shared source (existing static HTML/JS/CSS) -> build-pages.cjs -> `dist/` (web) ->
prepare-android.cjs -> `dist-android/` (native) -> Capacitor Android WebView.

The Android-specific copy disables the PWA installation/update/service-worker script and
manifest, without changing the hosted PWA. Business logic and UI are reused. Future native
OBD transport(s) will be explicit Android plugins with a Web fallback; no browser OBD
support is implied.

## Build

On GitHub, open **Actions > Android Capacitor Debug APK** for the latest successful
workflow on the Android work branch and download the `3al-tabloh-android-debug-apk` artifact.

On a development machine with Node 22+, JDK 21, and Android SDK API 36:

```sh
npm install
npm run build:android:web
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

Expected local output: `android/app/build/outputs/apk/debug/app-debug.apk`.

The CI debug APK uses a throwaway debug signing identity, and updates between separate CI
runs may be incompatible. **Do not uninstall a data-bearing installation to force an update.**
A durable release signing key and backup/restore tests are required before real use.

## Blockers before claiming Android ready

1. **Local data migration:** Browser/PWA IndexedDB (origin: web site) is not automatically
   shared with the isolated Capacitor WebView origin. Implement and test explicit encrypted
   export, schema validation, preview, consent, rollback and import. No automatic copy,
   cloud sync or database reset is performed.
2. **Authentication:** Google Identity Services' browser-origin-based sign-in may not
   function in an Android WebView. Implement an Android-supported sign-in flow and
   validate callback/origin restrictions without embedding client secrets.
3. **Files and downloads:** Verify Android SAF/permissions for JSON backup/restore,
   PDFs, CSV and image uploads. Web `<input type=file>` and browser print paths need QA.
4. **UI and life cycle:** Verify back navigation, keyboard, safe areas, rotate, RTL,
   deep links, app background/foreground, file downloads and offline restart.
5. **OBD:** Do not claim OBD or Bluetooth connectivity until Android-native transport
   implementation plus physical tests (Bluetooth Classic, BLE and USB adapter variants).
   Read-only first, no ECU clearing/writing.
6. **Distribution:** Confirm package ID, icon/splash, release signing, Google Play policy,
   privacy disclosures and versionCode before production distribution.

## Acceptance gate

- [ ] Web checks and Node tests pass on Android branch.
- [ ] Capacitor creates native Android project and compiles installable debug APK.
- [ ] App launch and all basic sections verified on **physical Android device**.
- [ ] Offline restart and data persistence verified on actual device.
- [ ] Export/import and migration verified with two devices and a non-sensitive test data set.
- [ ] Android Google sign-in and backups verified on a device.
- [ ] Separate validated native OBD implementation delivered if/when requested.

CI success is build evidence only. It does not prove the app UI works on a device.

## First verified GitHub build — 2026-11-22 (Cairo)

- Workflow run: https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/44959648971
- Source commit: `13c139dca9729947a8eb5a65b6515761689e3d49`
- Web validation, native asset preparation, Android project generation/sync: **passed**.
- Gradle `assembleDebug`: **BUILD SUCCESSFUL**.
- APK artifact: `3al-tabloh-android-debug-apk` (installable *debug* APK).
- Exact APK size: `5,941,453` bytes.
- SHA-256: `0000bf053dcfd0a88cc0df6f967ef6676e014f312b587b27572bd555d421b872`.
- Physical-device smoke tests, Google sign-in, backup/restore, OBD and Bluetooth:
  **not executed / not certified**. Passing build only establishes that the debug APK compiles.
