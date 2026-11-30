# 3al-Tabloh Drive Mode / AutoHome — Termux QA Runbook
29 November 2026 · opt-in Drive design branch · no production deployment

## Official names
Primary app: **3al-Tabloh**. In-app driving interface: **3al-Tabloh Drive Mode**. Optional Android HOME launcher: **3al-Tabloh AutoHome**. Android identity remains `com.altabloh.app`.

## Goal
Build **only an isolated QA Debug APK** from the same shared Web/Android source. The production identity stays `com.altabloh.app`, while the generated **debug build only** is assigned `com.altabloh.app.qa` and labeled **3al-Tabloh QA** (QA Home alias: **3al-Tabloh QA AutoHome**). No second source repository is created, and no versionCode or signing key is changed. Do not uninstall the official app, silently install, alter its stored data or publish the site.

## Prerequisites
- Termux packages already configured for this repository, including Node 22+, Java 21, Python, Git, zip, Gradle, Android SDK and the local aapt2 override when necessary.
- A clone of `drkarimelshenawy/3al-Tabloh` and the correct feature branch.
- Sufficient storage for the Android build and its dependencies.
- Network access to GitHub/npm/Gradle repositories during the first installation.
- Back up the installed app's personal data **before** a device upgrade test.

## Commands (copy in Termux)
```bash
cd ~/3al-Tabloh   # replace this with your actual checkout folder
git fetch origin feat/3al-tabloh-drive-launcher-20261129
git switch feat/3al-tabloh-drive-launcher-20261129
git pull --ff-only origin feat/3al-tabloh-drive-launcher-20261129
git status --short
bash scripts/drive-termux-qa.sh --web-only
bash scripts/drive-termux-qa.sh
```
Both scripts fail on a dirty tracked working tree or unexpected branch. `--web-only` tests Web/Android WebView asset preparation without compiling an Android APK. The final command compiles a **Debug test artifact** after verifying source and Web/PWA regressions. Compilation may need environment adjustments on each Termux installation.

## Output and behavior
`$HOME/AlTabloh-Drive-<UTC timestamp>-QA/` contains staged logs, source HEAD, current version, checksum and test-only APK when the Android build succeeds. The APK is debug-signed by the local Gradle environment, has a separate application ID, and can be **installed beside** the official application. The pipeline verifies the Gradle identity and (when available) the APK manifest with `aapt2` before copying it into **Downloads** as `3al-Tabloh-QA-1.0.5.0-<timestamp>.apk`. It does not upgrade the original app. Do not uninstall or clear the original app's data. The script does not copy signing secrets, invoke `apksigner sign`, run Firebase deploy, auto-install or push to GitHub.

## First installation of the separate QA app
After a green build, open **Files → Downloads** and select the generated `3al-Tabloh-QA-*.apk`. The app should appear as **3al-Tabloh QA**, while the existing **3al-Tabloh** remains installed. Test `3al-Tabloh Drive Mode` inside QA before selecting **3al-Tabloh QA AutoHome** in Android's HOME picker, and check how to restore the OEM Home before changing it.

**QA Firebase build fix (2026-11-29):** Debug uses generated `android/app/src/debug/google-services.json` containing an intentionally **nonexistent** Firebase project `tabloh-qa-offline-invalid` and matching `com.altabloh.app.qa` client. This is for compiling and UI testing only, **not a registered Firebase app**. The production `config/appcore-google-services.json`, normal `android/google-services.json` and signed release are unchanged. Native Firebase/Auth/FCM/AppCore services should be treated as **unavailable** in this QA build. If the system requests those services, do not test with real users or production accounts.

**QA limitations:** local storage is isolated by Android application ID, but **Web JavaScript in the shared UI, AppCore endpoints, hosted catalogs, login and other network integrations may still contact their normal production services**. The dummy native Firebase JSON does not block WebView network requests. For a fully disconnected test, disable internet access during the UI testing session. Do not test sign-in, notifications or remote writes with production data.  Avoid real-account writes and production notification tests. Native Google/Firebase features tied to the official app ID may be unavailable under the QA package until a separately configured test backend is supplied. No such backend is created by this QA package suffix.

If Gradle, manifest merging, aapt2 or the QA package verification fails, read the named step's log under `$HOME/AlTabloh-Drive-*-QA/` and **do not install the earlier same-package debug APK**.

## Android acceptance — before a signed update
1. Verify merged manifest has normal `MAIN/LAUNCHER` and optional `MAIN/HOME/DEFAULT`.
2. HOME should open Drive in the app and on repeated Home presses, including after returning from another app.
3. Android system chooser must still allow selecting the original Home. If unavailable, explain limitation rather than forcing defaults.
4. Test on head units 1024×600, 1280×720, phone portrait and an Android emulator.
5. Confirm all new themes and scenes, original settings reset, offline screen, RTL/LTR.
6. GPS and OBD show unavailable state before hardware connection; no fake readings.
7. Confirm existing Garage, maintenance, trips, backups, Web/PWA, AppCore and storage retained.
8. Only then plan a new `versionName` and increased `versionCode`, verify original signer against the actually installed APK, build/sign with the existing legitimate key and issue a release.

## Last Termux evidence
- Prior isolated Debug attempt failed at `app:processDebugGoogleServices`: production JSON had no `com.altabloh.app.qa` client. This build-time mismatch is the reason for adding the dedicated debug JSON.
- This code has not yet been compiled or installed on the user's phone after the fix; rerun the existing Termux script and check its logs. The generated QA JSON is deliberately not usable for real Firebase services.

## Known blockers at this checkpoint
- GitHub Actions reported a failed workflow; its job logs were not readable through the current connector, so root cause remains unknown.
- A user-confirmed Termux Debug compilation succeeded with the original package, but installing it was blocked by Android's package/signature conflict. The new QA isolation patch and merged manifest still need a fresh Termux build and installation test; real head unit HOME selection and full device data-retention tests remain open.
- Some OEM screens do not allow third-party HOME launchers.

## Recovery
If navigation or Home fails on a compatible Android device, open **Android Settings → Default apps → Home app**, and select the original launcher. Where the OEM hides this UI, use the manufacturer's documented settings. Never wipe application data as a workaround.

For full details read `docs/DRIVE_THEME_BIBLE.md` and `docs/DRIVE_IMPLEMENTATION_CHECKPOINT.md`.
