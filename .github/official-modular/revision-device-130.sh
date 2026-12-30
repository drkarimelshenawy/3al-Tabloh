#!/usr/bin/env bash
set -euo pipefail
mkdir -p evidence
PKG=com.altabloh.app
B=baseline/3al-Tabloh-1.3.0.apk
H=baseline/github-components
R=revision/tabloh_smart.r1.apk
test -f "$R"
adb wait-for-device
adb root; adb wait-for-device
test "$(adb shell id -u | tr -d '\r')" = 0
adb shell input keyevent 82
adb shell svc wifi disable || true
adb shell svc data disable || true
adb install-multiple "$B" "$H/tabloh_smart.apk" "$H/receipt_ocr.apk" "$H/navigation-x86_64.apk"
adb shell am start -W -n "$PKG/.MainActivity"
sleep 8
adb shell am force-stop "$PKG"
adb shell "echo revision-sentinel > /data/user/0/$PKG/files/revision-marker"
snapshot(){
  local label="$1"
  adb shell pm path "$PKG" | tr -d '\r' | tee "evidence/$label-paths.txt"
  adb shell dumpsys package "$PKG" > "evidence/$label-package.txt"
  while read -r path; do
    path="${path#package:}"
    hash=$(adb shell -n sha256sum "$path" | tr -d '\r' | cut -d ' ' -f1)
    printf '%s %s\n' "$hash" "${path##*/}"
  done < "evidence/$label-paths.txt" | sort -k2 > "evidence/$label-hashes.txt"
  cat "evidence/$label-hashes.txt"
  test "$(wc -l < "evidence/$label-hashes.txt")" = 4
}
snapshot before
adb install-multiple -r -p "$PKG" "$R"
snapshot after
python3 - <<'PY'
from pathlib import Path
import hashlib
def row(label):return {p:h for h,p in map(str.split,Path('evidence/'+label+'-hashes.txt').read_text().splitlines())}
a,b=row('before'),row('after')
assert a.keys()==b.keys() and len(a)==4
smart=next(p for p in a if 'tabloh_smart' in p)
assert a[smart]!=b[smart] and b[smart]==hashlib.sha256(Path('revision/tabloh_smart.r1.apk').read_bytes()).hexdigest()
assert all(a[p]==b[p] for p in a if p!=smart)
print('PASS only Smart changed; Core, OCR and Navigation bytes stayed identical')
PY
grep -q 'versionCode=1030000' evidence/after-package.txt
test "$(adb shell cat "/data/user/0/$PKG/files/revision-marker" | tr -d '\r')" = revision-sentinel
# Set a lab-only preference to exercise the real registry via the existing HOME alias.
adb shell "mkdir -p /data/user/0/$PKG/shared_prefs"
adb shell "echo '<map><string name=\"surface\">qa-launcher</string></map>' > /data/user/0/$PKG/shared_prefs/smart_mode_home_entry.xml; chown \$(stat -c %u:%g /data/user/0/$PKG) /data/user/0/$PKG/shared_prefs/smart_mode_home_entry.xml; restorecon /data/user/0/$PKG/shared_prefs/smart_mode_home_entry.xml"
adb shell am force-stop "$PKG"
adb logcat -c
adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.HOME -n "$PKG/.DriveHome"
sleep 10
adb shell dumpsys activity activities > evidence/extension-activities.txt
adb exec-out screencap -p > evidence/extension.png
adb logcat -d -v threadtime > evidence/extension-log.txt
grep -E 'mResumedActivity|topResumedActivity' evidence/extension-activities.txt | grep -q 'LabLauncherActivity'
adb shell cat "/data/user/0/$PKG/shared_prefs/smart-extension-startup-v1.xml" > evidence/pending.xml
grep -q 'pending' evidence/pending.xml
# Kill before markReady, then relaunch the identical HOME preference: fallback required.
adb shell am force-stop "$PKG"
adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.HOME -n "$PKG/.DriveHome"
sleep 15
adb shell dumpsys activity activities > evidence/fallback-activities.txt
adb exec-out screencap -p > evidence/fallback.png
adb shell cat "/data/user/0/$PKG/shared_prefs/smart-extension-startup-v1.xml" > evidence/blocked.xml
grep -q 'blocked:qa-launcher' evidence/blocked.xml
grep -E 'mResumedActivity|topResumedActivity' evidence/fallback-activities.txt | grep -q 'SmartModeActivity'
adb logcat -d -v threadtime > evidence/fallback-log.txt
if grep -E 'FATAL EXCEPTION|NoClassDefFoundError|NoSuchMethodError|NoSuchFieldError|VerifyError' evidence/fallback-log.txt | grep -q .; then exit 1; fi
echo 'PASS signed Smart revision startup via registry, same-build Core unchanged, interrupted launch fallback.'
