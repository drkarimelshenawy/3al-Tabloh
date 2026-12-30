#!/usr/bin/env bash
set -euo pipefail
mkdir -p evidence
PKG=com.altabloh.app
TARGET_VERSION="${TARGET_VERSION:-1.3.0}"
TARGET_BUILD="${TARGET_BUILD:-1030000}"
FROM_BUILD="${FROM_BUILD:-1020900}"
B=baseline/3al-Tabloh-$TARGET_VERSION.apk
H=baseline/github-components
adb wait-for-device
adb root; adb wait-for-device
test "$(adb shell id -u | tr -d '\r')" = 0
adb shell input keyevent 82
adb shell svc wifi disable || true
adb shell svc data disable || true
install_old(){
  adb install-multiple -r old/base.apk old/tabloh_smart.apk old/receipt_ocr.apk old/navigation-x86_64.apk
  adb shell am start -W -n "$PKG/.MainActivity"
  sleep 8
  adb shell am force-stop "$PKG"
  adb shell "echo migration-sentinel > /data/user/0/$PKG/files/migration-marker"
  adb shell "mkdir -p /data/user/0/$PKG/shared_prefs; echo '<map><string name=\"setting\">preserve-me</string></map>' > /data/user/0/$PKG/shared_prefs/migration-test.xml"
  adb shell pm path "$PKG" | tee evidence/old-paths.txt
  adb shell dumpsys package "$PKG" > evidence/old-package.txt
  grep -q "versionCode=$FROM_BUILD" evidence/old-package.txt
  for x in tabloh_smart receipt_ocr navigation; do grep -q "$x" evidence/old-paths.txt; done
}
check_data(){
  test "$(adb shell cat "/data/user/0/$PKG/files/migration-marker" | tr -d '\r')" = migration-sentinel
  adb shell cat "/data/user/0/$PKG/shared_prefs/migration-test.xml" | grep -q preserve-me
}
install_old
# Reproduce old installer's single-base transaction on a disposable emulator.
# Do not mark it as an atomic upgrade even if it preserves data.
set +e
adb install -r "$B" 2>&1 | tee evidence/base-only-result.txt
status=${PIPESTATUS[0]}
set -e
echo "single-base result=$status" | tee evidence/base-only-status.txt
adb shell pm path "$PKG" | tee evidence/base-only-paths.txt
adb shell dumpsys package "$PKG" > evidence/base-only-package.txt
check_data
if grep -q "versionCode=$TARGET_BUILD" evidence/base-only-package.txt; then
  echo "Single-base update installed; remaining split names:" | tee -a evidence/base-only-status.txt
  cat evidence/base-only-paths.txt
else
  grep -q "versionCode=$FROM_BUILD" evidence/base-only-package.txt
  echo 'Single-base upgrade did not replace old Core' | tee -a evidence/base-only-status.txt
fi
# Start second scenario on fresh disposable emulator data only.
adb uninstall "$PKG"
install_old
old_uid=$(sed -n 's/.*userId=\([0-9]*\).*/\1/p' evidence/old-package.txt | head -1)
adb install-multiple -r "$B" "$H/tabloh_smart.apk" "$H/receipt_ocr.apk" "$H/navigation-x86_64.apk"
adb shell pm path "$PKG" | tee evidence/migrated-paths.txt
adb shell dumpsys package "$PKG" > evidence/migrated-package.txt
grep -q "versionCode=$TARGET_BUILD" evidence/migrated-package.txt
for x in tabloh_smart receipt_ocr navigation; do grep -q "$x" evidence/migrated-paths.txt; done
test "$(grep -c '^package:' evidence/migrated-paths.txt)" = 4
new_uid=$(sed -n 's/.*userId=\([0-9]*\).*/\1/p' evidence/migrated-package.txt | head -1)
test -n "$old_uid" && test "$old_uid" = "$new_uid"
check_data
adb logcat -c
adb shell am start -W -n "$PKG/.MainActivity"
sleep 12
adb shell pidof "$PKG"
adb shell dumpsys activity activities > evidence/migrated-activities.txt
adb logcat -d -v threadtime > evidence/migrated-log.txt
adb exec-out screencap -p > evidence/migrated.png
grep -E 'mResumedActivity|topResumedActivity' evidence/migrated-activities.txt | grep -q "$PKG/"
if grep -E 'FATAL EXCEPTION|NoClassDefFoundError|NoSuchMethodError|NoSuchFieldError|VerifyError' evidence/migrated-log.txt | grep -q .; then exit 1; fi
echo "PASS official build $FROM_BUILD -> $TARGET_VERSION / $TARGET_BUILD atomic multi-APK migration: same UID, all three matching splits, file and preference markers survived, main activity resumed."
