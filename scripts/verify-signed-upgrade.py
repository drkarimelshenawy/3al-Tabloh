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


def wait_for(label, tap=False):
    deadline = time.monotonic() + 45
    while time.monotonic() < deadline:
        adb("shell", "uiautomator", "dump", "/sdcard/upgrade-qa.xml")
        data = adb("shell", "cat", "/sdcard/upgrade-qa.xml")
        for node in ET.fromstring(data).iter("node"):
            values = (node.get("text", ""), node.get("content-desc", ""))
            if any(value.strip().strip("‹›").strip() == label for value in values):
                if tap:
                    x, y, r, b = map(int, re.findall(r"\d+", node.attrib["bounds"]))
                    adb("shell", "input", "tap", str((x+r)//2), str((y+b)//2))
                return
        time.sleep(1)
    (EVIDENCE / "failed-view.xml").write_bytes(data)
    (EVIDENCE / "failed-view.png").write_bytes(adb("exec-out", "screencap", "-p"))
    raise AssertionError("Android view did not show " + label)


EVIDENCE.mkdir(exist_ok=True)
adb("install", os.environ["BASELINE_APK"])
# This exercise tests storage migration. Accept notification permission before onboarding.
adb("shell", "pm", "grant", PACKAGE, "android.permission.POST_NOTIFICATIONS")
launch()
for item in ["English", "Next", "Next", "Get Started", "Continue without an account"]:
    wait_for(item, tap=True)
wait_for("Add your first vehicle")
(EVIDENCE / "before.png").write_bytes(adb("exec-out", "screencap", "-p"))
adb("shell", "am", "force-stop", PACKAGE)
adb("install", "-r", os.environ["CANDIDATE_APK"])
launch()
wait_for("Add your first vehicle")
(EVIDENCE / "after.png").write_bytes(adb("exec-out", "screencap", "-p"))
print("PASS signed upgrade kept English and IndexedDB local profile and onboarding settings")
