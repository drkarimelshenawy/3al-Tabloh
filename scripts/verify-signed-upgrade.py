"""Verify existing local onboarding data and language after an in-place release upgrade."""
import os
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

PACKAGE = "com.altabloh.app"
EVIDENCE = Path("upgrade-qa")


def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=60)


def launch():
    adb("shell", "am", "start", "-W", "-n", PACKAGE + "/.MainActivity")


def find(view, label):
    for node in view.iter("node"):
        for field in ("text", "content-desc"):
            value = node.get(field, "").strip().strip("‹›").strip()
            if value == label:
                return node
    return None


def wait_for(label, advance_with=None):
    deadline = time.monotonic() + 100
    anr_captured = False
    while time.monotonic() < deadline:
        adb("shell", "uiautomator", "dump", "/sdcard/upgrade-qa.xml")
        data = adb("shell", "cat", "/sdcard/upgrade-qa.xml")
        tree = ET.fromstring(data)
        if find(tree, label) is not None:
            print("Observed", label, flush=True)
            return
        action = find(tree, advance_with) if advance_with else None
        if find(tree, "Close app") is not None and find(tree, "Wait") is not None:
            if not anr_captured:
                (EVIDENCE / "system-anr.txt").write_bytes(adb("shell", "dumpsys", "activity", "lastanr"))
                anr_captured = True
            action = find(tree, "Wait")
        if action is not None:
            x, y, r, b = map(int, re.findall(r"\d+", action.attrib["bounds"]))
            adb("shell", "input", "tap", str((x+r)//2), str((y+b)//2))
        time.sleep(1)
    (EVIDENCE / "failed-view.xml").write_bytes(data)
    (EVIDENCE / "failed-view.png").write_bytes(adb("exec-out", "screencap", "-p"))
    (EVIDENCE / "webview.txt").write_bytes(adb("shell", "dumpsys", "webviewupdate"))
    (EVIDENCE / "startup-log.txt").write_bytes(adb("logcat", "-d", "-t", "1800", "ActivityManager:I", "chromium:I", "AndroidRuntime:E", "Capacitor/Console:I", "*:S"))
    raise AssertionError("Android view did not show " + label)


EVIDENCE.mkdir(exist_ok=True)
# Exercise the offline app on a car-sized software-rendered emulator. Keep Google
# Play background work and remote release checks out of this local storage test.
adb("shell", "cmd", "connectivity", "airplane-mode", "enable")
adb("shell", "svc", "wifi", "disable")
adb("shell", "wm", "size", "720x1280")
adb("shell", "wm", "density", "240")
adb("install", os.environ["BASELINE_APK"])
# This exercise tests storage migration. Accept notification permission before onboarding.
adb("shell", "pm", "grant", PACKAGE, "android.permission.POST_NOTIFICATIONS")
launch()
# A WebView can expose a button before its startup cover stops intercepting taps.
# Drive each transition until Android actually exposes the following screen.
wait_for("Next", "English")
wait_for("Get Started", "3")
wait_for("Continue without an account", "Get Started")
wait_for("Add your first vehicle", "Continue without an account")
(EVIDENCE / "before.png").write_bytes(adb("exec-out", "screencap", "-p"))
adb("shell", "am", "force-stop", PACKAGE)
adb("install", "-r", os.environ["CANDIDATE_APK"])
launch()
wait_for("Add your first vehicle")
(EVIDENCE / "after.png").write_bytes(adb("exec-out", "screencap", "-p"))
print("PASS signed upgrade kept English and IndexedDB local profile and onboarding settings")
