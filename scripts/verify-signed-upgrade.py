"""Verify existing local onboarding data and language after an in-place release upgrade."""
import hashlib
import json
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


def install_candidate(apk):
    # The emulator may restart system_server under load. Wait for Android's
    # package service, then use the normal installer with the complete APK.
    for attempt in range(3):
        adb("wait-for-device")
        for _ in range(60):
            service = adb("shell", "service", "check", "package").decode()
            if service.strip() == "Service package: found":
                break
            time.sleep(2)
        result = subprocess.run(["adb", "install", "--no-incremental", "--no-streaming", "-r", apk],
                                capture_output=True, text=True, timeout=150)
        if result.returncode == 0:
            return
        reason = result.stdout + result.stderr
        print(reason, flush=True)
        if attempt == 2 or not any(text in reason for text in (
                "Can't find service: package", "device offline", "device not found", "DeadObjectException")):
            raise RuntimeError("Android package installation failed")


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


def finish_fixture_trip():
    """Use the installed release service to write a representative native trip."""
    component = PACKAGE + "/.TablohTripService"
    directory = "/data/user/0/" + PACKAGE + "/files/tracked-trips"
    adb("shell", "am", "start-foreground-service", "-n", component, "-a", "start",
        "--es", "vehicleId", "qa-upgrade-car", "--es", "vehicleLabel", "QA-Car")
    deadline = time.monotonic() + 35
    while time.monotonic() < deadline:
        try:
            active = json.loads(adb("shell", "cat", directory + "/active.json"))
            if active["vehicleId"] == "qa-upgrade-car" and active["phase"] == "running":
                break
        except (KeyError, ValueError, subprocess.CalledProcessError):
            pass
        time.sleep(1)
    else:
        raise AssertionError("Baseline native trip did not start")
    adb("shell", "am", "startservice", "-n", component, "-a", "finish")
    filename = directory + "/trip-" + active["id"] + ".json"
    for _ in range(25):
        try:
            data = adb("shell", "cat", filename)
            if json.loads(data)["phase"] == "finished":
                print("Observed completed native trip in 1.0.8.9", flush=True)
                return filename, data
        except (KeyError, ValueError, subprocess.CalledProcessError):
            pass
        time.sleep(1)
    raise AssertionError("Baseline native trip did not finish")


EVIDENCE.mkdir(exist_ok=True)
# Exercise the offline app on a car-sized software-rendered emulator. Keep Google
# Play background work and remote release checks out of this local storage test.
adb("root")
adb("wait-for-device")
adb("shell", "cmd", "connectivity", "airplane-mode", "enable")
adb("shell", "svc", "wifi", "disable")
adb("shell", "wm", "size", "720x1280")
adb("shell", "wm", "density", "240")
adb("install", os.environ["BASELINE_APK"])
# This exercise tests storage migration. Accept notification permission before onboarding.
adb("shell", "pm", "grant", PACKAGE, "android.permission.POST_NOTIFICATIONS")
for permission in ("ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"):
    adb("shell", "pm", "grant", PACKAGE, "android.permission." + permission)
# The emulator's test user can instrument the installed non-exported service.
# Android itself creates the history record in the application's private store.
trip_path, before_trip = finish_fixture_trip()
launch()
# A WebView can expose a button before its startup cover stops intercepting taps.
# Drive each transition until Android actually exposes the following screen.
onboarding_error = None
try:
    wait_for("Next", "English")
    wait_for("Get Started", "3")
    wait_for("Continue without an account", "Get Started")
    wait_for("Add your first vehicle", "Continue without an account")
except AssertionError as error:
    onboarding_error = error
(EVIDENCE / "before.png").write_bytes(adb("exec-out", "screencap", "-p"))
adb("shell", "am", "force-stop", PACKAGE)
adb("unroot")
install_candidate(os.environ["CANDIDATE_APK"])
adb("root")
adb("wait-for-device")
assert "versionName=1.0.9.0" in adb("shell", "dumpsys", "package", PACKAGE).decode()
after_trip = adb("shell", "cat", trip_path)
assert before_trip == after_trip and json.loads(after_trip)["vehicleId"] == "qa-upgrade-car"
digest = hashlib.sha256(after_trip).hexdigest()
(EVIDENCE / "trip-upgrade.txt").write_text("1.0.8.9 → 1.0.9.0 via install -r. Completed native trip SHA-256 before and after: " + digest + "\n")
print("PASS signed in-place upgrade preserved the finished trip byte-for-byte", flush=True)
launch()
if onboarding_error:
    raise onboarding_error
wait_for("Add your first vehicle")
(EVIDENCE / "after.png").write_bytes(adb("exec-out", "screencap", "-p"))
print("PASS signed upgrade kept English and IndexedDB local profile and onboarding settings")
