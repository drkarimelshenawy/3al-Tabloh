#!/usr/bin/env bash
set -euo pipefail
pkg=com.altabloh.app
out=benchmark-evidence
mkdir -p "$out"
test "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1
adb shell getprop ro.build.version.sdk
adb shell dumpsys webviewupdate > "$out/webview-update.txt"
adb logcat -v threadtime ActivityManager:I AndroidRuntime:E chromium:W '*:S' > "$out/android-runtime.txt" &
logcat_pid=$!
trap 'kill "$logcat_pid" 2>/dev/null || true' EXIT

ui=0
timeout --kill-after=15s 9m node scripts/android-native-map-ui-qa.cjs "$out" || ui=$?
printf 'Installed map UI exit: %s\n' "$ui"
offline=125
# Both scenarios use the same build, with fresh app data for the offline one.
# The emulator-only guard above prevents clearing a physical device.
if timeout 20s adb shell pm clear "$pkg" | grep -qx Success; then
  offline=0
  timeout --kill-after=15s 9m node scripts/android-offline-trip-qa.cjs || offline=$?
  for report in android-valhalla-route-result.json android-offline-trip-result.json; do
    if test -s "$report"; then cp "$report" "$out/"; fi
  done
fi
printf 'Installed offline trip exit: %s\n' "$offline"
test "$ui" -eq 0 && test "$offline" -eq 0
