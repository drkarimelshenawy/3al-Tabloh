# Core Android APK upgrade resume (source-only fix)

Base: component revisions candidate commit `3bda0dfed202a64588045897417773506432d138`, built from the existing split source archive plus its verified official preparation patches. This branch adds a final small textual patch to the materializer; the source archive, manifest, signer identity, build number and optional component paths remain unchanged. No release is produced.

## Behavior
- A user-confirmed core transfer stays foreground-backed across UI closure, with a progress notification; Android redelivery after process recreation reconstructs the original request and revalidates the native signer and current server policy before resuming. The non-exported service is explicitly not stopped by ordinary task dismissal. Android force-stop/foreground-service timeout can still stop the work, but the partial is preserved for the next explicit resume.
- The new dedicated private files directory is not the evictable cache; the legacy same-digest partial migrates forward without destructive truncation. Installer access remains restricted to that APK directory.
- A transient interrupted connection keeps the byte offset; an ignored Range or incorrect Content-Range cannot overwrite the prefix. Fresh canonical requests resolve the approved GitHub URL and allowed redirects, with bounded retries. Full size and SHA-256, installed and archive signers/package/version, live AppCore policy, and Android install confirmation remain required.
- The modal reads native progress before retry and after reopen, avoids duplicate requests, and never treats transferred bytes as installation.

## Verification
Restore the packed source with `python3 restore.py`, unzip, run `prepare-launch-candidate.py SOURCE CONFIG`, then `prepare-component-atomic-130.py SOURCE` as usual. For a source-only local fixture use a synthetic structurally valid official configuration; this does not verify real Firebase/Google authentication.
From the restored directory:
```
javac -d /tmp/tabloh-resume-test android/app/src/main/java/com/altabloh/app/AppCoreApkTransfer.java tests/AppCoreApkResumeTest.java
java -cp /tmp/tabloh-resume-test com.altabloh.app.AppCoreApkResumeTest
node --test tests/appcore-update-resume.test.cjs tests/component-modular-boundary.test.cjs tests/component-pilot.test.cjs
node --check android/app/src/main/assets/public/assets/app.js
```
Passed: exact-source reconstruction, transfer Java fixture (interruption, migration, resume through redirect, rejected invalid ranges, digest, no redownload), 2 update modal tests, 20 existing component tests, JavaScript syntax. No Android SDK/emulator or physical device acceptance here. Before publication, build/sign with existing identity and test real 1.2.9→1.3.x plus Home, Back, task swipe, process recreation, transient network loss, Android 14–16 foreground service, and retained optional splits, without uninstall or clearing user data. A previously installed old APK cannot gain this new downloader until updated.
