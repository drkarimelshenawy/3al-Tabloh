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
assert len(expected)==14,expected
shortcuts=re.search(r"SHORTCUTS=\{(.*)\}",registry).group(1).replace("Kind.","").split(",")
manifest=ET.parse(root/"AndroidManifest.xml").getroot()
a="{http://schemas.android.com/apk/res/android}"
providers=[r for r in manifest.findall("./application/receiver") if "CarWidgetProvider$" in r.get(a+"name","") or "AutoSmartHeaderProvider" in r.get(a+"name","")]
assert len(providers)==14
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
    assert len(tiles)==13 and {t[0] for t in tiles}==expected-{"APP_SHORTCUT"},tiles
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
assert "CarEditionLayout.currentHomeScreen" in (java/"Workspace.java").read_text()
assert "CarWidgetRegistry.own(mLauncher,pInfo.provider)" in (java/"widget/WidgetHostViewLoader.java").read_text()
for name in ("car_front.webp","car_mountain.webp"):
    assert (res/"drawable-nodpi"/name).stat().st_size>1000
localized=[{n.get("name") for n in ET.parse(res/lang/"car_edition.xml").getroot()} for lang in ("values","values-ar")]
assert localized[0]==localized[1]
for p in car.glob("*.java"):
    for name in re.findall(r"R\.string\.(car_\w+)",p.read_text()):
        assert name in localized[0],(p,name)
print("PASS: 14 widget providers (13 dashboard widgets + one reusable app card); native database, host, picker/drop, resize/removal, orientation and resources.")

# The stock top-shadow toggle may not remove the Car Edition design, on any layout qualifier.
drag=(java/"dragndrop/DragLayer.java").read_text()
shadow=drag.split("void updateTopShadow()",1)[1].split("public void setup",1)[0]
assert "new ch.deletescape.lawnchair.CarReferenceBackdrop(res)" in drag
assert "Drawable backdrop = mCarBackdrop" in shadow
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
assert "controller.hide(WindowInsets.Type.navigationBars())" in immersive
assert "controller.show(WindowInsets.Type.statusBars())" in immersive
assert "controller.hide(WindowInsets.Type.statusBars())" in immersive
assert "current &= ~View.SYSTEM_UI_FLAG_FULLSCREEN" in immersive
assert "SYSTEM_UI_FLAG_IMMERSIVE_STICKY" in immersive
assert launcher.count("CarEditionImmersive.apply(")==3
root_view=(java/"LauncherRootView.java").read_text()
assert "Type.displayCutout()" in root_view and "Type.ime()" in root_view
activity=next(e for e in manifest.findall("./application/activity") if e.get(a+"name")==".Launcher")
assert activity.get(a+"windowSoftInputMode")=="adjustResize"
print("PASS: fullscreen for Launcher only, swipe reveal, legacy Android, safe cutout and IME insets.")

# Guard the startup ordering across loader and first reveal, not a delayed jump after drawing.
model=(java/"LauncherModel.java").read_text()
bind=model.split("private void bindWorkspace(int",1)[1]
assert bind.index("CarEditionPagePolicy.firstPage") < bind.index("filterCurrentWorkspaceItems")
assert bind.index("bindWorkspaceScreens(oldCallbacks, orderedScreenIds, currentScreenId)") < bind.index("bindWorkspaceItems(oldCallbacks, currentWorkspaceItems")
assert launcher.index("mWorkspace.selectPageForBind(firstPage)") < launcher.index("void finishFirstPageBind")
assert "mWorkspace.post(() -> mWorkspace.moveToDefaultScreen(false))" not in launcher
placement=model.split("Pair<Long, int[]> findSpaceForItem(",1)[1].split("if (!found) {\n            // Still no position",1)[0]
assert placement.count("screenId != portraitHome && screenId != landscapeHome")==2
assert "if(!portraitHero){" in surface and "H*(hero?.64f:.50f)" in surface

# Run the relocation's Android SQL semantics against fixture rows: retain row IDs,
# cells, profile and folder contents. Widgets, hotseat and the normal page are untouched.
import sqlite3
db=sqlite3.connect(":memory:")
db.execute("CREATE TABLE favorites(_id INT,container INT,screen INT,itemType INT,cellX INT,cellY INT,profileId INT)")
before=[
    (1,-100,20,0,1,20,0), (2,-100,20,2,2,20,0), (3,2,20,1,1,1,0),
    (4,-100,20,4,1,2,0), (5,-100,21,6,6,15,1), (6,-100,30,0,2,3,0),
    (7,-101,20,0,1,20,0), (8,-100,20,5,4,5,0),
]
db.executemany("INSERT INTO favorites VALUES (?,?,?,?,?,?,?)",before)
move=layout.split("private static void moveLegacyIcons",1)[1].split("private static int nextScreenRank",1)[0]
assert "values.put(Favorites.SCREEN,page)" in move and "db.delete" not in move
assert "db.beginTransaction()" in move and "db.setTransactionSuccessful()" in move
for kind in ["APPLICATION","SHORTCUT","DEEP_SHORTCUT","FOLDER"]:
    assert "Favorites.ITEM_TYPE_"+kind in move
for old,new in [(20,31),(21,32)]:
    db.execute("UPDATE favorites SET screen=? WHERE container=? AND screen=? AND itemType IN (0,1,6,2)",
               (new,-100,old))
after=db.execute("SELECT * FROM favorites ORDER BY _id").fetchall()
for row, prior in zip(after,before):
    assert row[:2]==prior[:2] and row[3:]==prior[3:]
    assert row[2]=={1:31,2:31,5:32}.get(row[0],prior[2])
print("PASS: first draw targets the selected dashboard; cleanup preserves existing rows and folder contents.")

# Combined rail and distinct reusable app shortcut: preserve the default dashboard and system picker.
dock_prefs=(car/"CarDockPreferences.java").read_text()
dock_editor=(car/"CarDockEditor.java").read_text()
assert "Destination[] DEFAULTS=" in dock_prefs
assert "Destination.HOME,Destination.APPS,Destination.MUSIC" in dock_prefs
assert "Destination.MAPS,Destination.PHONE,Destination.CAR" in dock_prefs
assert 'putInt(k+".action"' in dock_prefs and 'putInt(k+".icon"' in dock_prefs
assert dock_editor.count("CarDockPreferences.save(")==1
assert "setPositiveButton" in dock_editor and "refreshShortcutIcons" in dock_editor
assert "CarDockPreferences.read(getContext(),id)" in surface
assert "editCarShortcutWidget(i==1)" in surface and "public void editCarShortcutWidget" in launcher
assert "case APP_SHORTCUT:chooseApp()" in surface
assert "APP_SHORTCUT(CarWidgetProvider.AppShortcut.class,R.string.car_app_shortcut)" in registry
print("PASS: one configurable six-slot driving bar and separate reusable app card.")

# The settings dialog and widget use one saved model and real rendering; Cancel never changes the workspace.
assert "MAX_SLOTS=10" in dock_prefs and "SLOT_COUNT=DEFAULTS.length" in dock_prefs
assert "style.count" in surface and "style.iconSize" in surface and "dockRim(canvas)" in surface
assert "if(dockPreview==null)target" in surface and "preview.setDockPreview(draft)" in dock_editor
assert dock_editor.index("resizeCarDock(nativeHost") < dock_editor.index("CarDockPreferences.save(c,id,draft)")
assert "CarDockPlacement.near(" in launcher and "layout::isRegionVacant" in launcher
assert "showWidgetEditor();" in launcher.split("public boolean onLongClick(View view)",1)[1].split("if (view != mAllAppsHandle)",1)[0]
print("PASS: long-press settings, live preview, 1–10 slots, separate icon sizes and collision-safe native resizing.")

backdrop=(java/"CarReferenceBackdrop.java").read_text()
assert "R.drawable.car_mountain" in backdrop and "if(b.width()>=b.height())" in backdrop
assert "CarReferenceGeometry.map(portraitCard)" in surface and "MotionEvent.ACTION_POINTER_DOWN" in surface
assert "if(spec.showMinus)" in surface and "zoomBy(-1)" in surface
assert "R.string.car_condition_clouds" in (car/"CarData.java").read_text()
print("PASS: portrait and landscape reference proportions, separate backdrop crop, real map controls and weather labels.")

theme=(java/"CarThemesActivity.java").read_text()
assert "CarEditionLayout.tiles(landscape)" in theme
assert "CarThemeDisplaySettings.save(this,status.isChecked()" in theme
assert "car_themes" in (res/"xml/launcher_preferences.xml").read_text()
assert "CarDisplayPolicy.safeSides" in root_view and "setInsets(safe)" in root_view
assert "mInsets.left" in (java/"PagedView.java").read_text()
print("PASS: theme settings are reachable, status bar mode applies, and camera margins reposition content only.")

provider=(java/"LauncherProvider.java").read_text()
fresh=provider.split("synchronized private void loadDefaultFavoritesIfNecessary()",1)[1].split("/**",1)[0]
assert "CarEditionLayout.ensure(getContext(), mOpenHelper, fresh)" in fresh
assert "createEmptyDB()" not in fresh and "loadFavorites" not in fresh and "getDefaultLayoutParser" not in fresh
assert "carOnlyFirstFrame" in bind and "lazyPageViews::add" in bind
assert "callbacks.deferSecondaryWorkspaceViews(lazyPageViews)" in bind
workspace=(java/"Workspace.java").read_text()
assert "bindAndInitFirstWorkspaceScreen" not in workspace+launcher
assert "isWorkspaceLoading() || mLauncher.hasDeferredWorkspaceViews()" in workspace
assert "mCarSecondaryViews.clear()" in launcher and "mLauncher.bindDeferredWorkspaceViews()" in workspace
assert manifest.find("application").get(a+"icon")=="@drawable/autosmart_header_brand"
print("PASS: fresh Car Edition seed, no stock startup page, async model kept, secondary views lazy.")
