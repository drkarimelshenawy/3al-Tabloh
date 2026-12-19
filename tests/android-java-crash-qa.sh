#!/usr/bin/env bash
set -euo pipefail
PKG=com.altabloh.app
ACTIVITY="$PKG/.MainActivity"
OUT="${RUNNER_TEMP:-/tmp}/tabloh-java-crash-qa"
mkdir -p "$OUT"
cleanup() {
  adb logcat -d -v threadtime AndroidRuntime:V ActivityTaskManager:V TablohCrashQA:V '*:S' > "$OUT/android-runtime.txt" || true
}
trap cleanup EXIT
test "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" = 36
test "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1
adb shell getprop ro.product.model
adb shell dumpsys webviewupdate
adb shell settings put global show_first_crash_dialog 0
adb shell settings put global show_restart_in_crash_dialog 0
adb shell input keyevent 82
adb install --no-streaming -r -g android/app/build/outputs/apk/debug/app-debug.apk
# Resume the previous real API 36 test with its exact persisted record; do not crash again.
PREVIOUS="${1:?Path to previous successful Android crash report required}"
echo "e53435bd01091c896ad1fe7bed3b54c3e93edaea2447573a51f14a6af388b99a  $PREVIOUS" | sha256sum -c -
grep -F 'java.lang.IllegalStateException: TABLOH_QA_OUTER' "$PREVIOUS"
grep -F 'Caused by: java.lang.IllegalArgumentException: TABLOH_QA_INNER' "$PREVIOUS"
adb shell am force-stop "$PKG"
adb shell -T "run-as $PKG sh -c 'mkdir -p no_backup && cat > no_backup/tabloh-last-java-crash.txt'" < "$PREVIOUS"
adb exec-out run-as "$PKG" cat no_backup/tabloh-last-java-crash.txt > "$OUT/persisted.txt"
cmp "$PREVIOUS" "$OUT/persisted.txt"
echo 'PASS: exact prior real Android crash record restored into fresh debug installation'
adb logcat -c
adb shell am start -W -n "$ACTIVITY" -a "$PKG.action.STARTUP_DIAGNOSTICS"
# Verify the same real dialog contains the persisted record and click its actual Copy button.
FOUND=0
for i in $(seq 1 20); do
  adb shell uiautomator dump /sdcard/tabloh-crash-qa.xml >/dev/null 2>&1 || true
  adb pull /sdcard/tabloh-crash-qa.xml "$OUT/dialog.xml" >/dev/null 2>&1 || true
  if test -s "$OUT/dialog.xml" && python3 - "$OUT/dialog.xml" > "$OUT/copy-button.txt" <<'PY'
import sys, re, xml.etree.ElementTree as ET
root=ET.parse(sys.argv[1]).getroot()
nodes=list(root.iter("node"))
text="\n".join(n.get("text", "") for n in nodes)
assert "TABLOH_QA_OUTER" in text and "TABLOH_QA_INNER" in text, "Saved report not visible"
button=next(n for n in nodes if n.get("resource-id") == "android:id/button1"
            and n.get("clickable") == "true"
            and n.get("text", "").strip().casefold() in ("copy report", "نسخ التقرير"))
assert button.get("enabled") == "true", "Copy report button is disabled"
x1,y1,x2,y2=map(int,re.findall(r"\d+",button.get("bounds","")))
print((x1+x2)//2,(y1+y2)//2)
PY
  then FOUND=1; break; fi
  sleep 2
done
test "$FOUND" = 1
NEW_PID="$(adb shell pidof -s "$PKG" | tr -d '\r')"
test -n "$NEW_PID"
adb exec-out screencap -p > "$OUT/report-visible.png"
read -r X Y < "$OUT/copy-button.txt"
adb shell input tap "$X" "$Y"
sleep 2
adb shell am start -W -n "$ACTIVITY" -a "$PKG.action.QA_VERIFY_CRASH_CLIPBOARD"
for i in $(seq 1 20); do
  if adb logcat -d -s TablohCrashQA:I | grep -F 'TABLOH_QA_CLIPBOARD_OK'; then
    echo 'PASS: prior Android crash report visible after reopening and actual clipboard matches persisted report'
    exit 0
  fi
  sleep 1
done
echo 'FAIL: clipboard did not match persisted report' >&2
exit 1
