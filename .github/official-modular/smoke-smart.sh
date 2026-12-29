#!/usr/bin/env bash
set -euo pipefail
ROOT="$1"
BASE="$ROOT/3al-Tabloh-1.2.9.apk"
HOST="$ROOT/components/release/v1020900"
PKG=com.altabloh.app
mkdir -p "$ROOT/smoke"
# This script runs only on the disposable CI emulator, never a customer's phone.
adb wait-for-device
adb root
adb wait-for-device
test "$(adb shell id -u | tr -d '\r')" = 0
adb shell input keyevent 82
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
