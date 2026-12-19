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
adb shell am start -W -n "$ACTIVITY"
for i in $(seq 1 30); do
  BEFORE="$(adb shell pidof -s "$PKG" | tr -d '\r' || true)"
  test -n "$BEFORE" && break
  sleep 1
done
test -n "$BEFORE"
adb logcat -c
adb shell am start -W -n "$ACTIVITY" -a "$PKG.action.QA_FORCE_JAVA_CRASH" || true
for i in $(seq 1 40); do
  CURRENT="$(adb shell pidof -s "$PKG" | tr -d '\r' || true)"
  if test -z "$CURRENT" || test "$CURRENT" != "$BEFORE"; then break; fi
  sleep 1
done
test "${CURRENT:-}" != "$BEFORE"
adb logcat -d -v threadtime AndroidRuntime:E '*:S' > "$OUT/intentional-crash.txt"
grep -F 'FATAL EXCEPTION: main' "$OUT/intentional-crash.txt"
grep -F "Process: $PKG" "$OUT/intentional-crash.txt"
grep -F 'TABLOH_QA_OUTER' "$OUT/intentional-crash.txt"
grep -F 'TABLOH_QA_INNER' "$OUT/intentional-crash.txt"
adb shell run-as "$PKG" cat no_backup/tabloh-last-java-crash.txt > "$OUT/persisted.txt"
grep -F 'JAVA_CRASH local record' "$OUT/persisted.txt"
grep -F 'java.lang.IllegalStateException: TABLOH_QA_OUTER' "$OUT/persisted.txt"
grep -F 'Caused by: java.lang.IllegalArgumentException: TABLOH_QA_INNER' "$OUT/persisted.txt"
grep -E 'MainActivity\.java:[0-9]+' "$OUT/persisted.txt"
echo 'PASS: original process died and nested exception was saved'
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
button=next(n for n in nodes if n.get("text","") in ("Copy report","نسخ التقرير"))
x1,y1,x2,y2=map(int,re.findall(r"\d+",button.get("bounds","")))
print((x1+x2)//2,(y1+y2)//2)
PY
  then FOUND=1; break; fi
  sleep 2
done
test "$FOUND" = 1
NEW_PID="$(adb shell pidof -s "$PKG" | tr -d '\r')"
test -n "$NEW_PID" && test "$NEW_PID" != "$BEFORE"
adb exec-out screencap -p > "$OUT/report-visible.png"
read -r X Y < "$OUT/copy-button.txt"
adb shell input tap "$X" "$Y"
sleep 2
adb shell am start -W -n "$ACTIVITY" -a "$PKG.action.QA_VERIFY_CRASH_CLIPBOARD"
for i in $(seq 1 20); do
  if adb logcat -d -s TablohCrashQA:I | grep -F 'TABLOH_QA_CLIPBOARD_OK'; then
    echo 'PASS: report visible after reopening and actual clipboard matches persisted report'
    exit 0
  fi
  sleep 1
done
echo 'FAIL: clipboard did not match persisted report' >&2
exit 1
