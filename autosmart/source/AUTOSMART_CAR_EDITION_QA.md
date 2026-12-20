# AutoSmart Car Edition 1.3.3

The two supplied dashboard designs are implemented as default native Workspace pages,
not a second launcher, a fixed screenshot, or another card layout engine. Existing
workspace rows are retained. Thirteen widget types are registered in the usual picker.
The new default pages use a 16×24 workspace grid, a separate layout for each orientation,
and a built-in blue mountain background. The native hotseat is hidden in favor of the
movable navigation widget; the app drawer retains its original grid.

AutoSmart-owned widgets use local IDs below -1 and a LauncherAppWidgetHostView
subclass, so automatic installation and adding them do not prompt for an Android
widget-binding permission. The original Android AppWidgetManager path remains for
external providers. The rich widgets render inside AutoSmart; other launchers get
a basic opening shortcut for new providers. The existing external header retains
its RemoteViews implementation.

Data: location permission enables live GPS speed and a foreground trip-distance
estimate, not OBD mileage. ODO is intentionally unavailable. Media metadata uses
Android notification/media-session access, and controls fall back to media key
events. Weather uses a user-selected city through Open-Meteo. Maps use visible
OpenStreetMap tiles (cached; no prefetch), Photon search and OSRM route geometry
when the user requests a route from an available current location. These public
services are online, rate-limited and not guaranteed production backends.
No background location service was added. Missing sensor/service readings are
shown as unavailable rather than copied from the mock-up.

## Verification
- Run scripts/check_header_widget.py and scripts/check_car_edition.py.
- Build :app:assembleDebug (minSdk 21, targetSdk 36).
- Install over a working AutoSmart build on an actual device, keeping data.
- Check initial portrait and landscape pages, rotate, and compare against reference
  images at equivalent aspect ratios. Verify long-press drag, resize, remove/re-add,
  header per-ID settings, normal app drawer and third-party widget binding.
- Grant/deny location and notification permissions; check live speed, GPS, playback,
  weather city selection, map attribution, pan/zoom, routing and offline fallbacks.
- Repeat on older Android car units, API 36, and 800×480 / 1024×600 / vertical screens.
- No device/emulator is connected in the current build environment; visual pixel
  comparison and interactive behavior remain device acceptance checks.

## Dashboard reference pass

- The Car Edition background belongs to the launcher drag layer on every resource
  configuration. Its mountain artwork is independent of the optional top shadow
  and does not set the Android system wallpaper.
- Reference chrome lives on native widgets: translucent header, clipped blue map
  panel with perspective and matching pan coordinates, front-car art under the
  speed dial, media artwork/waveform, weather, and two shortcut rails. The existing
  database, widget providers, drag/resize code and portrait grid are not replaced.
- Arabic UI uses the localized strings on an Arabic device. The supplied reference
  shows sample trip, ODO, temperature and navigation data; those values are never
  baked into the application. Route and position render only from live data.
- Verify with `python scripts/check_car_edition.py` and
  `python scripts/check_header_widget.py`. On an installed build, capture the fresh
  workspace at 16:9 and in portrait, check wallpaper with the shadow enabled and
  disabled, then long-press and resize an existing widget. Compare the visible
  window bounds, typography, and system insets to the reference; static checks
  do not prove a visual or operational match on a phone.

The native launcher window uses immersive fullscreen with swipe-to-reveal system
bars. Settings and other apps are not changed. Test the workspace and picker in
both directions, touch the edge to reveal Android controls, return from Settings,
and open the keyboard on the Apps search without covering the results controls.

### Stable startup and both reference layouts

The loader binds the orientation-specific Car Edition page before first reveal,
by screen ID rather than the legacy page number. Existing dashboards and user
widgets keep their positions. An upgrade moves standalone apps/shortcuts/folders
already sitting on a Car Edition dashboard to normal neighboring workspace pages;
their IDs, cell coordinates and folder children are retained. New automatically
added app icons are placed only on normal pages. A regular rebind preserves the
open page. Test cold Home, resume, rotation, open/close drawer, and a fresh boot
with pre-existing shortcuts before calling this verified on Android.

In portrait the enlarged speedometer and car art sit directly on the background,
while landscape retains the speed card. The shell remains immersive in both.

### Shortcut widgets

- **Driving shortcuts bar** is one six-slot widget. It uses a bottom rail in a wide
  slot and a vertical rail in a narrow slot. To change the current page's rail:
  **Add → Customize driving shortcuts**. Each slot can select an internal action
  or installed application, with automatic or independently chosen icon. Changes
  persist only on Save and are local to each widget instance.
- **App shortcut card** is a separate reusable picker widget. Tap a new card to
  select an installed app; add further copies and move/resize them independently.
  **Add → Edit shortcut card** can reassign an existing card on the current page.
  These use the original widget host rather than ordinary loose workspace icons.

### Driving bar widget settings

Long-press the rail itself (or use **Add → Customize driving shortcuts**).
Preview refreshes using the same native renderer as the widget. Set total slots
(1–10, with 6 by default), move slots up/down in the sequence, select a destination
or installed app and choose its independent icon. Widget width/height use workspace
cells. Applying a size tries the nearest overlapping position that fits without
moving neighbors; if it cannot fit, neither draft settings nor geometry commit.
“Move widget” starts the normal accessible workspace move and allows choosing a
cell. Position and style remain per widget instance.

Run the static checks and the Java placement fixture before installing. On Android,
verify long-press, preview/cancel, applying 3 and 10 icons, resize rejection next
to another widget, move, and relaunch in both orientations against the reference.

### Reference geometry calibration

The portrait and landscape maps use measured, card-relative positions for search
and controls; portrait shows compass, plus, and recenter, with pinch for either
zoom direction. Landscape also shows minus. Media art, play control, and weather
art use measured proportions, and the mountains and footer reflection use separate
crops in portrait instead of stretching the landscape asset. Weather labels
follow the app locale and still come from actual weather readings.

Run `CarReferenceGeometryTest` as a plain Java fixture, in addition to the
existing Python checks. The fixture verifies reference proportions and control
bounds; it does not replace screenshots from the installed launcher at 941×1672,
1672×941, and smaller Android viewports.

### Launcher Themes / camera clearance

Launcher Settings → **Themes** lists the current **AutoSmart Car Edition** with
portrait and landscape layout thumbnails. The thumbnails show the current
resource artwork and real widget grid, not a captured device screenshot. In
the same screen choose the original Android status bar or immersive full screen,
and choose automatic, extra right, extra left, or no extra camera margin.
Manual margins only affect landscape and never reduce system/cutout protection;
the wallpaper remains full bleed. Apply saves both settings for next Home/resume.

Run `CarDisplayPolicyTest` and the resource checks. Device acceptance must
include a simulated display cutout on each side, status bar shown/hidden,
landscape manual margin and return to portrait, and typing into the app drawer
to check the IME still receives its own insets.

### Cold launch starts in Car Edition

First install no longer imports Lawnchair's default favorites or a stock page;
it seeds Car Edition directly and uses the AutoSmart brand for the Android
launch icon. For an upgrade, user rows and screen IDs are preserved. The loader
keeps metadata needed for correct placement and backups, but does not inflate
old page widgets, stock search or hotseat views at first launch. The selected
orientation is the only dashboard with views attached on first draw. Secondary
views attach once on deliberate workspace navigation or edit (swipe, overview
or drag); until then empty shells must not be stripped from the database.
A legacy search row is added only when that actual old page is used.

Run `CarWorkspaceViewQueueTest`, `CarEditionPagePolicyTest` and the Python
checks. Device validation: fresh install starts with Car Edition, upgrade a
fixture with a legacy folder/shortcut/widget, record cold startup in both
orientations, and verify the old content is present after intentional paging.
Rebind, remove an app, add a widget, swipe and drag across pages, and verify no
duplicates or data loss. Static tests do not establish physical-device startup
time or delivery of a visual capture.
