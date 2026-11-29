# 3al-Tabloh Drive Mode / AutoHome — Termux QA Runbook
29 November 2026 · opt-in Drive design branch · no production deployment

## Official names
Primary app: **3al-Tabloh**. In-app driving interface: **3al-Tabloh Drive Mode**. Optional Android HOME launcher: **3al-Tabloh AutoHome**. Android identity remains `com.altabloh.app`.

## Goal
Build **only a QA Debug APK** from the same shared Web/Android source. Do not replace the installed official APK, silently install, recreate the signing key, import production data or publish the site. The Android package remains `com.altabloh.app`. Driver Mode and Android HOME are separate choices.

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
`$HOME/AlTabloh-Drive-<UTC timestamp>-QA/` contains staged logs, source HEAD, current version, checksum and test-only APK when the Android build succeeds. The APK is debug-signed by the local Gradle environment and **cannot safely update a production-signed installation**. Do not try to overwrite the old installed APK with it. The script does not copy signing secrets, invoke `apksigner sign`, run Firebase deploy, auto-install or push to GitHub.

## Android acceptance — before a signed update
1. Verify merged manifest has normal `MAIN/LAUNCHER` and optional `MAIN/HOME/DEFAULT`.
2. HOME should open Drive in the app and on repeated Home presses, including after returning from another app.
3. Android system chooser must still allow selecting the original Home. If unavailable, explain limitation rather than forcing defaults.
4. Test on head units 1024×600, 1280×720, phone portrait and an Android emulator.
5. Confirm all new themes and scenes, original settings reset, offline screen, RTL/LTR.
6. GPS and OBD show unavailable state before hardware connection; no fake readings.
7. Confirm existing Garage, maintenance, trips, backups, Web/PWA, AppCore and storage retained.
8. Only then plan a new `versionName` and increased `versionCode`, verify original signer against the actually installed APK, build/sign with the existing legitimate key and issue a release.

## Known blockers at this checkpoint
- GitHub Actions reported a failed workflow; its job logs were not readable through the current connector, so root cause remains unknown.
- Debug Android compile, real head unit HOME selection and full device data-retention tests not yet observed as passing.
- Some OEM screens do not allow third-party HOME launchers.

## Recovery
If navigation or Home fails on a compatible Android device, open **Android Settings → Default apps → Home app**, and select the original launcher. Where the OEM hides this UI, use the manufacturer's documented settings. Never wipe application data as a workaround.

For full details read `docs/DRIVE_THEME_BIBLE.md` and `docs/DRIVE_IMPLEMENTATION_CHECKPOINT.md`.
