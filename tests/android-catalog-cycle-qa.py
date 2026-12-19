#!/usr/bin/env python3
"""Exercise the real signed application on Android API 36 via its visible UI."""
import os, re, subprocess, sys, time, xml.etree.ElementTree as ET
from pathlib import Path
PKG="com.altabloh.app"
ACT=PKG+"/.MainActivity"
OUT=Path(os.environ.get("RUNNER_TEMP","/tmp"))/"tabloh-catalog-fix-qa"
OUT.mkdir(parents=True,exist_ok=True)
def adb(*args,check=True):
    return subprocess.run(["adb",*args],check=check,stdout=subprocess.PIPE,stderr=subprocess.STDOUT).stdout
def shell(*args,check=True):
    return adb("shell",*args,check=check).decode(errors="replace").strip()
def dump():
    # WebView's changing accessibility tree can prevent the first idle-state dump.
    remote="/sdcard/tabloh-ui.xml"
    local=OUT/"last-ui.xml"
    errors=[]
    for i in range(8):
        shell("rm","-f",remote,check=False)
        status=shell("uiautomator","dump",remote,check=False)
        try:
            local.unlink(missing_ok=True)
            adb("pull",remote,str(local))
            root=ET.parse(local).getroot()
            if root.tag=="hierarchy" and list(root.iter("node")):
                confirm = next((n for n in root.iter("node")
                                if n.get("package") == "com.android.systemui"
                                and n.get("resource-id") == "com.android.systemui:id/ok"), None)
                title = any(n.get("resource-id") == "com.android.systemui:id/immersive_cling_title"
                            for n in root.iter("node"))
                if confirm is not None and title:
                    bounds = list(map(int, re.findall(r"\d+", confirm.get("bounds", ""))))
                    if len(bounds) == 4 and bounds[2] > bounds[0] and bounds[3] > bounds[1]:
                        print("Dismissing Android first-use fullscreen prompt", flush=True)
                        tap(bounds)
                        continue
                return root
            errors.append("empty hierarchy")
        except (ET.ParseError, OSError, subprocess.CalledProcessError) as exc:
            errors.append(str(exc))
        print("UI dump retry",i+1,status,errors[-1],flush=True)
        time.sleep(2)
    (OUT/"ui-dump-failed.png").write_bytes(adb("exec-out","screencap","-p"))
    raise AssertionError("No valid accessibility hierarchy: "+repr(errors))
def labels(n):
    return [n.get("text","").strip(),n.get("content-desc","").strip()]
def target(root,words,classes=None,contains=False):
    for n in root.iter("node"):
        if classes and n.get("class") not in classes: continue
        if not any(w.casefold()==v.casefold() or (contains and w.casefold() in v.casefold()) for w in words for v in labels(n)): continue
        nums=list(map(int,re.findall(r"\d+",n.get("bounds",""))))
        if len(nums)==4 and nums[2]>nums[0] and nums[3]>nums[1]: return nums
    return None
def tap(b):
    shell("input","tap",str((b[0]+b[2])//2),str((b[1]+b[3])//2))
    time.sleep(1)
def click(words,timeout=25,contains=False):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        try:
            root=dump(); b=target(root,words,contains=contains)
            if b: tap(b); return
        except (ET.ParseError,subprocess.CalledProcessError): pass
        time.sleep(1)
    raise AssertionError("UI missing: "+str(words))
def capture(name):
    (OUT/(name+".png")).write_bytes(adb("exec-out","screencap","-p"))
    (OUT/(name+".xml")).write_bytes(ET.tostring(dump(),encoding="utf-8"))
def start():
    shell("am","force-stop",PKG)
    print(shell("am","start","-W","-n",ACT),flush=True)
    time.sleep(15)
def pid():
    return shell("pidof","-s",PKG,check=False)
def fill(index,value,clear=False):
    root=dump()
    fields=[n for n in root.iter("node") if n.get("class")=="android.widget.EditText" and n.get("enabled")=="true" and n.get("bounds") and (lambda b: len(b)==4 and b[2]>b[0] and b[3]>b[1])(list(map(int,re.findall(r"\d+",n.get("bounds","")))))]
    assert len(fields)>index, "Missing input field"
    b=list(map(int,re.findall(r"\d+",fields[index].get("bounds","")))); tap(b)
    if clear:
        shell("input","keyevent","KEYCODE_MOVE_END")
        for _ in range(12): shell("input","keyevent","KEYCODE_DEL")
    shell("input","text",value)
    shell("input","keyevent","4")
    time.sleep(2)
def wait_step(number,timeout=35):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        root=dump()
        if target(root,[f"Step {number} of 5",f"المرحلة {number} من 5"],contains=True):
            print("Wizard confirmed step",number,flush=True)
            capture("wizard-step-"+str(number))
            return
        # The heading may be offscreen after keyboard interaction; scroll to top.
        shell("input","swipe","540","450","540","1500","350")
        time.sleep(1)
    raise AssertionError("Wizard did not reach step "+str(number))
def choose_button(words,timeout=25):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        root=dump()
        b=target(root,words,classes=["android.widget.Button","android.widget.ToggleButton"],contains=True)
        if b: tap(b); return
        time.sleep(1)
    raise AssertionError("Catalog button missing: "+str(words))
def onboard():
    for _ in range(20):
        root=dump()
        print("Onboarding visible:", [v for n in root.iter("node") for v in labels(n) if v][:30],flush=True)
        (OUT/"onboarding-last.xml").write_bytes(ET.tostring(root,encoding="utf-8"))
        (OUT/"onboarding-last.png").write_bytes(adb("exec-out","screencap","-p"))
        if target(root,["Drive Mode"],contains=False): return
        b=target(root,["English"])
        if b and target(root,["Next","التالي","Get Started","ابدأ الآن"],contains=True):
            tap(b)
            click(["Next","التالي"],contains=True); click(["Next","التالي"],contains=True)
            click(["Get Started","ابدأ الآن"],contains=True)
            continue
        b=target(root,["Continue without an account","المتابعة بدون حساب"],contains=True)
        if b: tap(b); continue
        if target(root,["Add your first vehicle","إضافة مركبتك الأولى"],contains=True):
            wait_step(1)
            click(["Next","التالي"],contains=True)
            wait_step(2)
            fill(0,"Toyota")
            choose_button(["Toyota","تويوتا"])
            click(["Next","التالي"],contains=True)
            wait_step(3)
            fill(0,"Corolla")
            choose_button(["Corolla","كورولا"])
            click(["Next","التالي"],contains=True)
            wait_step(4)
            fill(0,"12345")
            click(["Next","التالي"],contains=True)
            wait_step(5)
            click(["Add vehicle","إضافة مركبة"],contains=True)
            continue
        time.sleep(2)
    capture("onboarding-failure")
    raise AssertionError("Dashboard did not become available")
def wait_mode(mode,name):
    words=["Exit Drive Mode","خروج من وضع القيادة"] if mode=="drive" else ["AutoHome"]
    first=pid(); assert first and first.isdigit(),"App process missing"
    deadline=time.monotonic()+90
    while time.monotonic()<deadline:
        try:
            root=dump()
            # Do not mistake the optional first-use tour for the actual cockpit.
            tour = target(root,["تخطّي الخطوة","تخطي الخطوة","Skip step","Skip this step"])
            if tour:
                print("Skipping optional cockpit tour step: "+mode,flush=True)
                tap(tour)
                assert pid()==first,"Process exited during cockpit tour: "+mode
                continue
            if target(root,words): break
        except (ET.ParseError,subprocess.CalledProcessError): pass
        assert pid()==first,"Process exited while loading "+mode
        time.sleep(2)
    else: capture(name+"-missing"); raise AssertionError("Mode not visible: "+mode)
    capture(name+"-visible")
    time.sleep(30)
    assert pid()==first,"Process changed after opening "+mode
    root=dump()
    assert target(root,words),"Mode no longer visible: "+mode
    assert any(n.get("package")==PKG for n in root.iter("node")),"App not in foreground"
    capture(name+"-stable")
    print("PASS: "+name+" visible and stayed open 30 seconds",flush=True)
def modes(name):
    start()
    onboard()
    capture(name+"-dashboard")
    click(["Drive Mode"])
    wait_mode("drive",name+"-drive")
    shell("am","force-stop",PKG)
    shell("am","start","-W","-n",PKG+"/.DriveHome","-a","android.intent.action.MAIN","-c","android.intent.category.HOME")
    time.sleep(5)
    wait_mode("autohome",name+"-autohome")
def install(apk):
    print(adb("install","--no-streaming","-r","-g",str(apk)).decode(),flush=True)
def uninstall():
    adb("uninstall",PKG,check=False)
assert shell("getprop","ro.build.version.sdk")=="36"
assert shell("getprop","sys.boot_completed")=="1"
print(shell("getprop","ro.product.model"),shell("dumpsys","webviewupdate"),flush=True)
shell("settings","put","global","show_first_crash_dialog","0")
shell("input","keyevent","82")
baseline,fixed=map(Path,sys.argv[1:3])
try:
    # Start with the signed candidate before any vehicle onboarding. These native
    # shortcut smoke checks supplement, not replace, actual in-app dashboard clicks.
    uninstall(); install(fixed)
    for mode,action in [("drive","OPEN_DRIVE"),("autohome","OPEN_AUTOHOME")]:
        shell("am","force-stop",PKG)
        print(shell("am","start","-W","-n",ACT,"-a",PKG+".action."+action),flush=True)
        time.sleep(8)
        wait_mode(mode,"clean-fixed-shortcut-"+mode)
    modes("clean-fixed")
    uninstall(); install(baseline)
    modes("baseline-124")
    install(fixed)
    # No uninstall or clear between the baseline and update.
    start()
    root=dump()
    assert target(root,["Drive Mode"]),"Previous dashboard data not retained"
    assert target(root,["Corolla","كورولا"],contains=True),"Previously created vehicle not retained"
    modes("upgrade-124-to-fixed")
    print("PASS: signed candidate confirmed on clean install and in-place upgrade",flush=True)
except Exception:
    (OUT/"failure-screen.png").write_bytes(adb("exec-out","screencap","-p",check=False))
    (OUT/"failure-activity.txt").write_text(shell("dumpsys","activity","activities",check=False))
    raise
finally:
    (OUT/"android-runtime.txt").write_bytes(adb("logcat","-d","-v","threadtime","AndroidRuntime:V","chromium:V","ActivityTaskManager:V","*:S",check=False))
