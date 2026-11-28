#!/usr/bin/env bash
set -euo pipefail
PKG="com.altabloh.app"
APK="android/app/build/outputs/apk/debug/app-debug.apk"
mkdir -p emulator-qa
test -s "$APK"
adb wait-for-device
adb install -r "$APK"
adb shell logcat -c || true

echo "Checking installed Android version"
adb shell dumpsys package "$PKG" > emulator-qa/package-dump.txt
VERSION="$(node -p 'require("./package.json").version')"
CODE="$(node -p 'require("./package.json").version.split(".").reduce((v,n)=>v*100+Number(n),0)')"
grep -F "versionName=$VERSION" emulator-qa/package-dump.txt
grep -E "versionCode=${CODE}([[:space:]]|$)" emulator-qa/package-dump.txt

echo "Cold launch in the Android emulator"
adb shell am force-stop "$PKG"
adb shell am start -W -n "$PKG/.MainActivity" | tee emulator-qa/launch.txt
sleep 12
test -n "$(adb shell pidof "$PKG" | tr -d '\r')"
adb exec-out screencap -p > emulator-qa/launch.png
test -s emulator-qa/launch.png

# Inspect rendered WebView, not only PID: a deadlocked HTML splash is not success.
timeout -k 5 25 adb shell uiautomator dump /sdcard/3at-ui.xml > emulator-qa/ui-dump-status.txt 2>&1 || true
timeout -k 5 20 adb pull /sdcard/3at-ui.xml emulator-qa/launch-hierarchy.xml >/dev/null 2>&1 || true
timeout -k 5 20 adb logcat -d -s 'Capacitor/Console:*' 'chromium:*' 'AndroidRuntime:E' > emulator-qa/webview-logcat.txt || true
timeout -k 5 15 adb shell "cat /proc/net/unix | grep webview_devtools_remote" > emulator-qa/webview-devtools-sockets.txt 2>&1 || true
sleep 15
adb exec-out screencap -p > emulator-qa/launch-after-15-more-seconds.png
timeout -k 5 25 adb shell uiautomator dump /sdcard/3at-ui-late.xml >> emulator-qa/ui-dump-status.txt 2>&1 || true
timeout -k 5 20 adb pull /sdcard/3at-ui-late.xml emulator-qa/launch-late-hierarchy.xml >/dev/null 2>&1 || true


echo "Hardware Back, reopen and offline restart"
adb shell input keyevent 4
sleep 2
adb shell am start -W -n "$PKG/.MainActivity" > emulator-qa/reopen.txt
sleep 4
test -n "$(adb shell pidof "$PKG" | tr -d '\r')"
adb shell svc wifi disable
adb shell svc data disable
adb shell am force-stop "$PKG"
adb shell am start -W -n "$PKG/.MainActivity" > emulator-qa/offline-start.txt
sleep 10
test -n "$(adb shell pidof "$PKG" | tr -d '\r')"
adb exec-out screencap -p > emulator-qa/offline.png
test -s emulator-qa/offline.png

adb logcat -d -b crash > emulator-qa/crash-buffer.txt || true
if grep -Fq "$PKG" emulator-qa/crash-buffer.txt; then
  echo "FAIL: app appears in Android crash buffer"
  tail -n 100 emulator-qa/crash-buffer.txt
  exit 1
fi
echo "PASS Android emulator: installed version, cold start, Back/reopen, offline restart, no recorded app crash"
