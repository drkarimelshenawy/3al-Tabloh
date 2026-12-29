#!/usr/bin/env bash
set -euo pipefail
ROOT="$1"
BASE="$ROOT/3al-Tabloh-1.2.9.apk"
HOST="$ROOT/components/release/v1020900"
PKG=com.altabloh.app
mkdir -p "$ROOT/smoke"
# This script runs only on the disposable CI emulator, never a customer's phone.
for try in $(seq 1 12); do
  timeout 20 adb wait-for-device || true
  adb root || true
  sleep 3
  if [ "$(adb shell id -u 2>/dev/null | tr -d '\r')" = 0 ]; then break; fi
done
test "$(adb shell id -u | tr -d '\r')" = 0
adb shell input keyevent 82
# API 24 provider is Chrome/WebView 69 in the stock system image. Capture actual UI.
# Its informational missing framework TracingController is not an unhandled exception.
# The expected stock-browser result is recovery only, not a claim of full support.
if [ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" = 24 ]; then
  logbase="$ROOT/smoke"
  adb shell dumpsys package com.android.chrome > "$logbase/chrome-package.txt"
  adb shell dumpsys package com.google.android.webview > "$logbase/webview-package.txt" || true
  adb shell svc wifi disable || true
  adb shell svc data disable || true
  adb shell settings put secure immersive_mode_confirmations confirmed || true
  adb logcat -c
  adb install "$BASE"
  adb shell am start -W -n "$PKG/.MainActivity" | tee "$logbase/base-start.txt"
  sleep 15
  adb shell pidof "$PKG" | tee "$logbase/base-pid.txt"
  adb shell dumpsys activity activities > "$logbase/base-activities.txt"
  adb exec-out screencap -p > "$logbase/base.png"
  # Stock API24 UiAutomator has a system-process accessibility crash; use actual screenshots
  # and OCR for all visual assertions instead, leaving the app unmodified.
  adb logcat -d -v threadtime > "$logbase/base-log.txt"
  fail_unexpected() {
    grep -E 'FATAL EXCEPTION|NoClassDefFoundError|NoSuchMethodError|NoSuchFieldError|VerifyError' "$1" | grep -vE ' I art +: Rejecting re-init on previously-failed class .*java.lang.NoClassDefFoundError: Failed resolution of: Landroid/webkit/TracingController;' > "$2" || true
    test ! -s "$2"
  }
  fail_unexpected "$logbase/base-log.txt" "$logbase/base-linkage-errors.txt"
  grep -E 'mResumedActivity|topResumedActivity' "$logbase/base-activities.txt" | grep -q 'com.altabloh.app/.MainActivity'
  # UI evidence must contain the explicit recovery notice, not merely an alive PID.
  # API24 Chrome69 accessibility exposes only the WebView container. OCR the actual screenshot.
  tesseract "$logbase/base.png" stdout -l eng > "$logbase/base-screen-ocr.txt" 2> "$logbase/base-ocr-stderr.txt"
  grep -qi 'Update Android System WebView or Chrome' "$logbase/base-screen-ocr.txt"
  grep -qi 'Your data is preserved' "$logbase/base-screen-ocr.txt"
  echo "PASS API24 stock WebView: recovery instructions displayed; full app requires an updated provider"
  adb shell am force-stop "$PKG"
  adb shell mkdir -p /data/local/tmp/tabloh-qa
  # Use the actual app's inherited package-installer mode, one module at a time.
  # Persist install-commit result and raw log to distinguish legacy ADB issues from invalid APK.
  install_split_legacy() {
    local label="$1" file="$2" size session created result
    size=$(stat -c %s "$file")
    adb push "$file" "/data/local/tmp/tabloh-qa/$label.apk" || return 1
    created=$(adb shell pm install-create -r -p "$PKG" -S "$size" | tr -d '\r')
    printf '%s\n' "$created" | tee "$logbase/$label-install-create.txt"
    session=$(printf '%s\n' "$created" | sed -n 's/.*\[\([0-9][0-9]*\)\].*/\1/p')
    test -n "$session" || return 1
    adb shell pm install-write -S "$size" "$session" "$label.apk" "/data/local/tmp/tabloh-qa/$label.apk" | tee "$logbase/$label-install-write.txt" || { adb shell pm install-abandon "$session" || true; return 1; }
    result=$(adb shell pm install-commit "$session" 2>&1 | tr -d '\r') || true
    printf '%s\n' "$result" | tee "$logbase/$label-install-commit.txt"
    adb logcat -d -v threadtime > "$logbase/$label-install-log.txt"
    if ! printf '%s\n' "$result" | grep -q '^Success'; then
      adb shell pm install-abandon "$session" || true
      return 1
    fi
    adb shell rm -f "/data/local/tmp/tabloh-qa/$label.apk"
    adb shell pm path "$PKG" | tee "$logbase/$label-paths.txt"
    grep -q "$label" "$logbase/$label-paths.txt"
  }
  split_failure=0
  install_split_legacy tabloh_smart "$HOST/tabloh_smart/tabloh_smart.apk" || split_failure=1
  install_split_legacy receipt_ocr "$HOST/receipt_ocr/receipt_ocr.apk" || split_failure=1
  install_split_legacy navigation "$HOST/navigation/x86_64/navigation.apk" || split_failure=1
  adb shell pm path "$PKG" | tee "$logbase/installed-paths.txt"
  if [ "$split_failure" != 0 ]; then
    echo 'FAIL API24 split compatibility: inspect exact PackageInstaller results; no APK or checks bypassed'
    exit 1
  fi
  # The actual modules are present. Test both native entry points; on this frozen
  # old WebView either a working native surface or a recovery page must be visible.
  for label in smart-home smart-drive; do
    adb shell am force-stop "$PKG"
    adb logcat -c
    if [ "$label" = smart-home ]; then
      adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n "$PKG/.DriveHome"
    else
      adb shell am start -W -a android.intent.action.VIEW -d 'geo:0,0' -n "$PKG/.SmartLocation"
    fi
    sleep 15
    adb shell pidof "$PKG" | tee "$logbase/$label-pid.txt"
    adb shell dumpsys activity activities > "$logbase/$label-activities.txt"
    adb exec-out screencap -p > "$logbase/$label.png"
    adb logcat -d -v threadtime > "$logbase/$label-log.txt"
    fail_unexpected "$logbase/$label-log.txt" "$logbase/$label-linkage-errors.txt"
    adb shell cat "/data/user/0/$PKG/no_backup/smart-mode-events.txt" > "$logbase/$label-events.txt" || true
    # Document exact visible recovery or actual mode-ready signal; do not require a
    # fully functioning old WebView, which the base gate already shows is unsupported.
    grep -E 'mResumedActivity|topResumedActivity' "$logbase/$label-activities.txt" | grep -q "$PKG/"
    if [ "$label" = smart-home ]; then marker=ready.smart-home; else marker=ready.smart; fi
    tesseract "$logbase/$label.png" stdout -l eng > "$logbase/$label-screen-ocr.txt" 2> "$logbase/$label-ocr-stderr.txt" || true
    if ! grep -E " EVENT $marker$" "$logbase/$label-events.txt" > /dev/null && ! grep -qi 'Update Android System WebView or Chrome' "$logbase/$label-screen-ocr.txt"; then
      echo "FAIL $label: neither readiness nor compatibility recovery observed"; exit 1
    fi
  done
  # Verify non-destructive split removal and reinstall in the same disposable package,
  # leaving the base and other modules installed (not uninstall/clear).
  adb shell am force-stop "$PKG"
  created=$(adb shell pm install-create -r -p "$PKG" | tr -d '\r')
  printf '%s\n' "$created" | tee "$logbase/remove-ocr-create.txt"
  session=$(printf '%s\n' "$created" | sed -n 's/.*\[\([0-9][0-9]*\)\].*/\1/p')
  test -n "$session"
  if ! adb shell cmd package install-remove "$session" receipt_ocr | tee "$logbase/remove-ocr-write.txt"; then
    adb shell pm install-abandon "$session" || true
    echo "Stock shell does not expose split removal through cmd package; app API not disproven"
    exit 1
  fi
  result=$(adb shell pm install-commit "$session" 2>&1 | tr -d '\r') || true
  printf '%s\n' "$result" | tee "$logbase/remove-ocr-commit.txt"
  adb logcat -d -v threadtime > "$logbase/remove-ocr-log.txt"
  printf '%s\n' "$result" | grep -q '^Success'
  adb shell pm path "$PKG" | tee "$logbase/after-remove-ocr-paths.txt"
  ! grep -q receipt_ocr "$logbase/after-remove-ocr-paths.txt"
  for split in base.apk tabloh_smart navigation; do grep -q "$split" "$logbase/after-remove-ocr-paths.txt"; done
  install_split_legacy receipt_ocr "$HOST/receipt_ocr/receipt_ocr.apk"
  echo 'PASS API24 stock provider: remove/reinstall OCR without removing base or other splits'
  echo 'PASS API24 compatibility-only smoke: old-provider recovery + signed module install + native entry probes; not full UI support'
  exit 0
fi
adb logcat -c
adb install "$BASE"
adb shell am start -W -n "$PKG/.MainActivity"
sleep 10
adb shell dumpsys activity activities > "$ROOT/smoke/base-activities.txt"
adb shell pm path "$PKG" > "$ROOT/smoke/base-paths.txt"
test "$(grep -c '^package:' "$ROOT/smoke/base-paths.txt")" = 1
adb shell pidof "$PKG" | tee "$ROOT/smoke/base-pid.txt"
grep -E 'mResumedActivity|topResumedActivity' "$ROOT/smoke/base-activities.txt" | grep -q 'com.altabloh.app/.MainActivity'
adb logcat -d -v threadtime > "$ROOT/smoke/base-log.txt"
if grep -E 'FATAL EXCEPTION|NoClassDefFoundError|NoSuchMethodError|NoSuchFieldError|VerifyError' "$ROOT/smoke/base-log.txt" | grep -q .; then
  echo "Fatal/linkage errors in clean base launch"; exit 1
fi
adb exec-out screencap -p > "$ROOT/smoke/base.png"
echo "PASS base: clean install and entry without any optional splits"
adb shell am force-stop "$PKG"
# Install same signed base and independent optional modules as production.
adb install-multiple -r "$BASE" "$HOST/tabloh_smart/tabloh_smart.apk" "$HOST/receipt_ocr/receipt_ocr.apk" "$HOST/navigation/x86_64/navigation.apk"
adb shell pm path "$PKG" | tee "$ROOT/smoke/installed-paths.txt"
for split in tabloh_smart receipt_ocr navigation; do grep -q "$split" "$ROOT/smoke/installed-paths.txt"; done
# Avoid network dependence and testing against real accounts. Both exports are
# Android entry paths that call the same SmartModule.open/SmartModeActivity.
adb shell svc wifi disable || true
adb shell svc data disable || true
check_mode() {
  label="$1"; shift
  adb shell am force-stop "$PKG"
  adb logcat -c
  adb shell am start -W "$@" | tee "$ROOT/smoke/$label-start.txt"
  sleep 15
  adb shell pidof "$PKG" | tee "$ROOT/smoke/$label-pid.txt"
  adb shell dumpsys activity activities > "$ROOT/smoke/$label-activities.txt"
  adb logcat -d -v threadtime > "$ROOT/smoke/$label-log.txt"
  adb exec-out screencap -p > "$ROOT/smoke/$label.png"
  adb shell cat "/data/user/0/$PKG/no_backup/smart-mode-events.txt" > "$ROOT/smoke/$label-events.txt"
  event=ready.smart
  if [ "$label" = smart-home ]; then event=ready.smart-home; fi
  grep -F " EVENT $event" "$ROOT/smoke/$label-events.txt" | grep -q -E " $event$"
  grep -E 'mResumedActivity|topResumedActivity' "$ROOT/smoke/$label-activities.txt" | grep -q 'com.altabloh.app/.SmartModeActivity'
  if grep -E 'FATAL EXCEPTION|NoClassDefFoundError|NoSuchMethodError|NoSuchFieldError|VerifyError' "$ROOT/smoke/$label-log.txt" | grep -q .; then
    echo "Fatal/linkage errors in $label emulator launch"; exit 1
  fi
  echo "PASS $label: Smart activity remained resumed with no fatal/linkage errors"
}
check_mode smart-home -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n "$PKG/.DriveHome"
check_mode smart-drive -a android.intent.action.VIEW -d 'geo:0,0' -n "$PKG/.SmartLocation"
