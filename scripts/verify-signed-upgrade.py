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
BASELINE_VERSION = os.environ.get("EXPECTED_BASELINE_VERSION_NAME", "1.0.9.0")
BASELINE_CODE = int(os.environ.get("EXPECTED_BASELINE_VERSION_CODE", "1000900"))
CANDIDATE_VERSION = os.environ.get("EXPECTED_VERSION_NAME", "1.0.9.3")
CANDIDATE_CODE = int(os.environ.get("EXPECTED_VERSION_CODE", "1000903"))


def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=60)


def set_adbd_root(enabled):
    """Wait for adbd to reconnect and verify the uid after its restart."""
    expected_uid = b"0" if enabled else b"2000"
    command = "root" if enabled else "unroot"
    for attempt in range(4):
        adb("wait-for-device")
        try:
            if adb("shell", "id", "-u").strip() == expected_uid:
                return
        except subprocess.CalledProcessError:
            time.sleep(1)
            continue
        if attempt < 3:
            change = subprocess.run(["adb", command], capture_output=True, text=True, timeout=40)
            if change.returncode:
                print(f"adb {command}: {change.stderr.strip()}", flush=True)
            time.sleep(2)
    raise RuntimeError(f"adbd did not switch to uid {expected_uid.decode()} after {command}")


def assert_installed_version(name, code):
    package = adb("shell", "dumpsys", "package", PACKAGE).decode()
    assert re.search(r"(?m)^\s*versionName=" + re.escape(name) + r"\s*$", package), (PACKAGE, name)
    assert re.search(r"(?m)^\s*versionCode=" + str(code) + r"(?:\s|$)", package), (PACKAGE, code)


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
    data = b"<hierarchy/>"
    while time.monotonic() < deadline:
        try:
            adb("shell", "uiautomator", "dump", "/sdcard/upgrade-qa.xml")
        except subprocess.CalledProcessError as error:
            if error.returncode != 137:
                raise
            time.sleep(2)
            continue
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
                print(f"Observed completed native trip in {BASELINE_VERSION}", flush=True)
                return filename, data
        except (KeyError, ValueError, subprocess.CalledProcessError):
            pass
        time.sleep(1)
    raise AssertionError("Baseline native trip did not finish")


def verify_profile():
    launch()
    wait_for("Next", "English")
    wait_for("Get Started", "3")
    wait_for("Continue without an account", "Get Started")
    wait_for("Add your first vehicle", "Continue without an account")
    (EVIDENCE / "before.png").write_bytes(adb("exec-out", "screencap", "-p"))
    adb("shell", "am", "force-stop", PACKAGE)
    install_candidate(os.environ["CANDIDATE_APK"])
    launch()
    wait_for("Add your first vehicle")
    (EVIDENCE / "after.png").write_bytes(adb("exec-out", "screencap", "-p"))
    print("PASS signed upgrade kept English and IndexedDB local profile and onboarding settings")


def verify_trip():
    set_adbd_root(True)
    for permission in ("ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"):
        adb("shell", "pm", "grant", PACKAGE, "android.permission." + permission)
    trip_path, before = finish_fixture_trip()
    adb("shell", "am", "force-stop", PACKAGE)
    set_adbd_root(False)
    install_candidate(os.environ["CANDIDATE_APK"])
    set_adbd_root(True)
    after = adb("shell", "cat", trip_path)
    assert before == after and json.loads(after)["vehicleId"] == "qa-upgrade-car"
    digest = hashlib.sha256(after).hexdigest()
    (EVIDENCE / "trip-upgrade.txt").write_text(f"{BASELINE_VERSION} → {CANDIDATE_VERSION} via install -r. Completed native trip SHA-256 before and after: {digest}\n")
    print("PASS signed in-place upgrade preserved the finished trip byte-for-byte", flush=True)


EVIDENCE.mkdir(exist_ok=True)
# Each fixture gets a fresh emulator and the two original-signed APKs.
adb("shell", "cmd", "connectivity", "airplane-mode", "enable")
adb("shell", "svc", "wifi", "disable")
adb("shell", "wm", "size", "720x1280")
adb("shell", "wm", "density", "240")
adb("install", os.environ["BASELINE_APK"])
assert_installed_version(BASELINE_VERSION, BASELINE_CODE)
adb("shell", "pm", "grant", PACKAGE, "android.permission.POST_NOTIFICATIONS")
{"profile": verify_profile, "trip": verify_trip}[os.environ["UPGRADE_FIXTURE"]]()
assert_installed_version(CANDIDATE_VERSION, CANDIDATE_CODE)
print(f"PASS installed {PACKAGE} version={CANDIDATE_VERSION} versionCode={CANDIDATE_CODE}", flush=True)
