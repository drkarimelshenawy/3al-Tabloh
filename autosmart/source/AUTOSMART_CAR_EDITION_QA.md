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
