#!/usr/bin/env bash
set -euo pipefail
ROOT="$1"; OLD="$2"; OUT="$3"; PKG=com.altabloh.app
mkdir -p "$OUT"
adb wait-for-device
adb root
adb wait-for-device
test "$(adb shell id -u | tr -d '\r')" = 0
adb shell input keyevent 82
adb shell settings put secure immersive_mode_confirmations confirmed || true
adb shell getprop ro.build.version.sdk > "$OUT/api.txt"
adb shell dumpsys webviewupdate > "$OUT/webview.txt" || true
adb shell dumpsys package com.android.chrome | grep -E 'versionName|versionCode' > "$OUT/chrome.txt" || true
adb shell dumpsys package com.google.android.webview | grep -E 'versionName|versionCode' > "$OUT/system-webview.txt" || true
adb shell svc wifi disable || true
adb shell svc data disable || true
capture() {
  local label="$1"; shift
  adb shell am force-stop "$PKG"
  adb logcat -c
  adb shell am start -W "$@" | tee "$OUT/$label-start.txt"
  sleep 15
  adb shell pidof "$PKG" | tee "$OUT/$label-pid.txt"
  adb shell dumpsys activity activities > "$OUT/$label-activities.txt"
  adb exec-out screencap -p > "$OUT/$label.png"
  if timeout 30 adb shell uiautomator dump /sdcard/tabloh-qa-window.xml > "$OUT/$label-ui-command.txt" 2>&1; then
    adb pull /sdcard/tabloh-qa-window.xml "$OUT/$label-ui.xml" > /dev/null
    adb shell rm -f /sdcard/tabloh-qa-window.xml
  fi
  adb logcat -d -v threadtime > "$OUT/$label-log.txt"
  # Every error is still kept in the raw log. The only excluded match is
  # the exact informational ART rejection in the old system Chrome provider
  # (TracingController was not available until Android 9). It is not a fatal exception.
  grep -E 'FATAL EXCEPTION|NoClassDefFoundError|NoSuchMethodError|NoSuchFieldError|VerifyError' "$OUT/$label-log.txt" | grep -vE ' I art +: Rejecting re-init on previously-failed class .*java.lang.NoClassDefFoundError: Failed resolution of: Landroid/webkit/TracingController;' > "$OUT/$label-linkage-errors.txt" || true
  if [ -s "$OUT/$label-linkage-errors.txt" ]; then
    echo "Unexpected runtime linkage/fatal evidence in $label"; return 1
  fi
  grep -E 'mResumedActivity|topResumedActivity' "$OUT/$label-activities.txt" | grep -q "$PKG/"
}
adb install "$OLD"
capture baseline-128 -n "$PKG/.MainActivity" || echo 'Baseline native probe failed'
adb shell pm path "$PKG" > "$OUT/baseline-paths.txt"
adb shell dumpsys package "$PKG" | grep -E 'versionName=|versionCode=' > "$OUT/baseline-version.txt"
adb shell am force-stop "$PKG"
adb install -r "$ROOT/3al-Tabloh-1.2.9.apk"
capture candidate-129 -n "$PKG/.MainActivity" || echo 'Candidate native probe failed'
adb shell pm path "$PKG" > "$OUT/candidate-paths.txt"
adb shell dumpsys package "$PKG" | grep -E 'versionName=|versionCode=' > "$OUT/candidate-version.txt"
test "$(grep -c '^package:' "$OUT/candidate-paths.txt")" = 1
grep -q 'versionCode=1020900' "$OUT/candidate-version.txt"
# Probe native optional split installation even when the frozen WebView is too old for the web UI.
adb shell am force-stop "$PKG"
HOST="$ROOT/components/release/v1020900"
adb install-multiple -r "$ROOT/3al-Tabloh-1.2.9.apk" "$HOST/tabloh_smart/tabloh_smart.apk" "$HOST/receipt_ocr/receipt_ocr.apk" "$HOST/navigation/x86_64/navigation.apk"
adb shell pm path "$PKG" | tee "$OUT/installed-paths.txt"
for split in tabloh_smart receipt_ocr navigation; do grep -q "$split" "$OUT/installed-paths.txt"; done
capture smart-home -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n "$PKG/.DriveHome" || echo 'Smart Home native probe failed'
adb shell cat "/data/user/0/$PKG/no_backup/smart-mode-events.txt" > "$OUT/smart-home-events.txt" || true
capture smart-drive -a android.intent.action.VIEW -d 'geo:0,0' -n "$PKG/.SmartLocation" || echo 'Smart Drive native probe failed'
adb shell cat "/data/user/0/$PKG/no_backup/smart-mode-events.txt" > "$OUT/smart-drive-events.txt" || true
# Native resumed alone does not prove the UI works. Fail if expected onboarding
# content cannot be observed or any unexpected fatal/linkage evidence exists.
if ! grep -Eq 'التالي|Next|مرحب|Welcome' "$OUT/candidate-129-ui.xml" 2>/dev/null; then
  echo 'BLOCKED: Android 7 stock WebView UI not proven; inspect baseline and candidate screenshots/UI evidence.'
  exit 1
fi
for label in baseline-128 candidate-129 smart-home smart-drive; do
  test ! -s "$OUT/$label-linkage-errors.txt"
  test -s "$OUT/$label-pid.txt"
done
grep -Fq ' EVENT ready.smart-home' "$OUT/smart-home-events.txt"
grep -Fq ' EVENT ready.smart' "$OUT/smart-drive-events.txt"
echo 'PASS: stock API24 UI observable, exact 1.2.8 to 1.2.9 install upgrade, optional modules and Smart native entries.'
