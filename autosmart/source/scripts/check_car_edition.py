#!/usr/bin/env python3
"""Static registration, geometry and native-widget integration checks, not device UI tests."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]/"app/src/main"
java=root/"java/ch/deletescape/lawnchair"
car=java/"widget/car"
res=root/"res"
layout=(java/"CarEditionLayout.java").read_text()
registry=(car/"CarWidgetRegistry.java").read_text()
expected=set(re.findall(r"^\s+(\w+)\((?:AutoSmartHeaderProvider|CarWidgetProvider\.\w+)\.class",registry,re.M))
assert len(expected)==13,expected
shortcuts=re.search(r"SHORTCUTS=\{(.*)\}",registry).group(1).replace("Kind.","").split(",")
manifest=ET.parse(root/"AndroidManifest.xml").getroot()
a="{http://schemas.android.com/apk/res/android}"
providers=[r for r in manifest.findall("./application/receiver") if "CarWidgetProvider$" in r.get(a+"name","") or "AutoSmartHeaderProvider" in r.get(a+"name","")]
assert len(providers)==13
for provider in providers:
    metadata=provider.find("meta-data").get(a+"resource").split("/")[-1]
    info=ET.parse(res/"xml"/(metadata+".xml")).getroot()
    assert info.get(a+"resizeMode")=="horizontal|vertical"
    assert info.get(a+"widgetCategory")=="home_screen"
    assert provider.get(a+"exported")=="false"

# Interpret the explicit native cell coordinates, including the loop-generated shortcut rows.
land,port=layout.split("if (landscape) {",1)[1].split("} else {",1)
def read_tiles(block,landscape):
    tiles=[("HEADER",0,0,16,3 if landscape else 2)]
    for match in re.finditer(r"new Tile\(Kind\.(\w+),(\d+),(\d+),(\d+),(\d+)\)",block):
        kind,*coords=match.groups();tiles.append((kind,*map(int,coords)))
    if landscape:
        assert "1+i*2,19,i==6?3:2,5" in block
        tiles += [(k,1+i*2,19,3 if i==6 else 2,5) for i,k in enumerate(shortcuts)]
    else:
        assert "i*4,16,4,2" in block
        tiles += [(k,i*4,16,4,2) for i,k in enumerate(shortcuts[:4])]
        for i,*coords in re.findall(r"new Tile\(shortcuts\[(\d+)\],(\d+),(\d+),(\d+),(\d+)\)",block):
            tiles.append((shortcuts[int(i)],*map(int,coords)))
    seen={}
    for k,x,y,w,h in tiles:
        assert 0<=x<x+w<=16 and 0<=y<y+h<=24,(k,x,y,w,h)
        for row in range(y,y+h):
            for col in range(x,x+w):
                assert (col,row) not in seen,(k,seen.get((col,row)),col,row)
                seen[col,row]=k
    assert len(tiles)==13 and {t[0] for t in tiles}==expected,tiles
    print(("Landscape" if landscape else "Portrait")+f": {len(tiles)} widgets, {len(seen)}/384 occupied cells, no overlap")
read_tiles(land,True);read_tiles(port,False)
assert "db.beginTransaction()" in layout and "db.setTransactionSuccessful()" in layout
assert "Favorites.ITEM_TYPE_APPWIDGET" in layout and "CarWidgetRegistry.localId(id)" in layout
host=(car/"CarWidgetHostView.java").read_text()
launcher=(java/"Launcher.java").read_text()
assert "extends LauncherAppWidgetHostView" in host
assert "updateAppWidgetSize(Bundle" in host and "super.updateAppWidgetSize" not in host
assert "new CarWidgetHostView" in launcher and "CarWidgetRegistry.local(item.appWidgetId)" in launcher
assert "completeAddAppWidget(id, info, new CarWidgetHostView" in launcher
assert "CarWidgetRegistry.delete(this,widgetInfo.appWidgetId)" in launcher
assert "mAppWidgetManager.bindAppWidgetIdIfAllowed" in launcher
assert "CarEditionLayout.homeScreen" in (java/"Workspace.java").read_text()
assert "CarWidgetRegistry.own(mLauncher,pInfo.provider)" in (java/"widget/WidgetHostViewLoader.java").read_text()
for name in ("car_front.webp","car_mountain.webp"):
    assert (res/"drawable-nodpi"/name).stat().st_size>1000
localized=[{n.get("name") for n in ET.parse(res/lang/"car_edition.xml").getroot()} for lang in ("values","values-ar")]
assert localized[0]==localized[1]
for p in car.glob("*.java"):
    for name in re.findall(r"R\.string\.(car_\w+)",p.read_text()):
        assert name in localized[0],(p,name)
print("PASS: 13 framework providers; native database, host, picker/drop, resize/removal, orientation and resources.")

# The stock top-shadow toggle may not remove the Car Edition design, on any layout qualifier.
drag=(java/"dragndrop/DragLayer.java").read_text()
shadow=drag.split("void updateTopShadow()",1)[1].split("public void setup",1)[0]
assert "R.drawable.car_edition_wallpaper" in shadow
assert "backdrop, mTopShadow" in shadow and "setBackground(backdrop)" in shadow
for variant in res.glob("layout*/launcher.xml"):
    assert ET.parse(variant).getroot()[0].get(a+"background")=="@drawable/workspace_bg",variant

surface=(car/"CarWidgetSurface.java").read_text()
tiles=(car/"CarMapTiles.java").read_text()
assert "clip.addRoundRect" in surface and "canvas.clipPath(clip)" in surface
assert "perspective.setPolyToPoly(" in tiles and "inverse.mapPoints(touch)" in tiles
assert tiles.index("canvas.restore();")<tiles.index("location.hasBearing()")
assert "data.route.size()>1" in tiles and "if(data.validLocation())" in tiles
for name in re.findall(r'"car-fonts/([^"]+)"',surface):
    assert (root/"assets/car-fonts"/name).stat().st_size>1000
assert (root/"assets/car-fonts/LICENSE.txt").is_file()
for name in ["cloud","locate","map_color","youtube_color"]:
    assert ET.parse(res/"drawable"/("car_icon_"+name+".xml")).getroot().tag=="vector"
print("PASS: Car Edition backdrop, clipped native widget chrome, inverse map drag, data and visual assets.")

# Hide only the system bars, not the cutout/IME insets, and permit their temporary return on swipe.
immersive=(java/"CarEditionImmersive.java").read_text()
assert "BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE" in immersive
assert "Type.statusBars() | WindowInsets.Type.navigationBars()" in immersive
assert "SYSTEM_UI_FLAG_IMMERSIVE_STICKY" in immersive
assert launcher.count("CarEditionImmersive.apply(")==3
root_view=(java/"LauncherRootView.java").read_text()
assert "Type.displayCutout()" in root_view and "Type.ime()" in root_view
activity=next(e for e in manifest.findall("./application/activity") if e.get(a+"name")==".Launcher")
assert activity.get(a+"windowSoftInputMode")=="adjustResize"
print("PASS: fullscreen for Launcher only, swipe reveal, legacy Android, safe cutout and IME insets.")
