#!/usr/bin/env python3
"""Structural regression checks for the native AutoSmart header widget (no Android device)."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1] / "app/src/main"
ANDROID = "{http://schemas.android.com/apk/res/android}"
CAR = ROOT / "java/ch/deletescape/lawnchair/widget/car"
RES = ROOT / "res"
provider = ET.parse(RES / "xml/autosmart_header_provider.xml").getroot()
manifest = ET.parse(ROOT / "AndroidManifest.xml").getroot()
app = manifest.find("application")
assert provider.tag == "appwidget-provider"
assert provider.get(ANDROID + "resizeMode") == "horizontal|vertical"
assert provider.get(ANDROID + "configure").endswith(".HeaderConfigActivity")
assert provider.get(ANDROID + "widgetCategory") == "home_screen"
receiver = next(n for n in app.findall("receiver")
                if n.get(ANDROID + "name", "").endswith(".AutoSmartHeaderProvider"))
assert receiver.get(ANDROID + "exported") == "false"
assert receiver.find("meta-data").get(ANDROID + "resource") == "@xml/autosmart_header_provider"
assert any(n.get(ANDROID + "name") == "android.appwidget.action.APPWIDGET_UPDATE"
           for n in receiver.findall("intent-filter/action"))

expected = {"header_root", "header_logo", "header_clock_block", "header_clock",
            "header_date", "header_settings", "header_network", "header_bluetooth",
            "header_gps", "header_edit"}
for name in ("compact", "wide", "stacked"):
    root = ET.parse(RES / f"layout/autosmart_header_{name}.xml").getroot()
    assert all(n.tag in {"LinearLayout", "TextClock", "ImageView"} for n in root.iter())
    ids = [n.get(ANDROID + "id").split("/")[-1] for n in root.iter()
           if n.get(ANDROID + "id")]
    assert set(ids) == expected and len(ids) == len(expected), name
    assert root.find(".//*[@android:id='@+id/header_logo']",
                     {"android": ANDROID.strip("{}")}).get(ANDROID + "src") == "@drawable/autosmart_header_brand"

old = [RES / "layout-land/autosmart_car_header.xml", RES / "layout-port/autosmart_car_header.xml"]
assert not any(p.exists() for p in old)
assert "autosmart_car_header" not in (RES / "layout/launcher.xml").read_text()

model = (ROOT / "java/ch/deletescape/lawnchair/model/WidgetsModel.java").read_text()
assert "AutoSmartHeaderProvider.isProvider(context, widgetItem2.componentName)" in model
assert "ownHeader || this.mAppFilter.shouldShowApp" in model
implementation = (CAR / "AutoSmartHeaderProvider.java").read_text()
assert "extends AppWidgetProvider" in implementation
assert "new RemoteViews(land, port)" in implementation
assert "onAppWidgetOptionsChanged" in implementation
assert "onDeleted" in implementation and "onRestored" in implementation
prefs = (CAR / "HeaderPreferences.java").read_text()
assert 'id + (landscape ? ".land." : ".port.")' in prefs
assert "write(e, id, false, portrait)" in prefs and "write(e, id, true, landscape)" in prefs
launcher = (ROOT / "java/ch/deletescape/lawnchair/Launcher.java").read_text()
assert "mHeaderStatusMonitor.start(this)" in launcher
assert "mHeaderStatusMonitor.stop(this)" in launcher
strings = []
for locale in ("values", "values-ar"):
    strings.append({n.get("name") for n in ET.parse(RES / locale / "autosmart_header.xml").getroot()})
assert strings[0] == strings[1]
for java in CAR.glob("*.java"):
    for name in re.findall(r"R\.string\.(autosmart_header_\w+)", java.read_text()):
        assert name in strings[0], (java.name, name)
print("PASS: provider registration, native picker, 3 layouts, resize/callbacks, per-ID/orientation settings, lifecycle and translations")

# Long-press draws the same non-TextView widget in both the preview and outline.
# Modern Android rejects clipRect(rect, Region.Op.REPLACE) on this path.
drag_preview = (ROOT / "java/ch/deletescape/lawnchair/graphics/DragPreviewProvider.java").read_text()
assert not re.search(r"\.clipRect\([^;]+,\s*(?:Region\.)?Op\.(?:REPLACE|UNION|XOR|REVERSE_DIFFERENCE)\b",
                     drag_preview), "Widget drag uses a prohibited Android Canvas clip operation"
assert "destCanvas.clipRect(rect);" in drag_preview
assert drag_preview.count("drawDragView(canvas);") == 2
print("PASS: widget drag bitmap and outline share Android-compatible clipping")
