# AutoSmart 1.3.2 — native Header widget

The header is a framework AppWidget, not an overlay on the launcher screen. It
uses the existing picker, widget binding/configuration activity, workspace cells,
dragging, resize frame and removal path. The old static include is removed.
Only the built-in header is exempted from the widget picker self-package filter;
the app drawer filter remains unchanged.

Settings are stored per appWidgetId, with portrait and landscape appearance
records. The clock and date are Android TextClock views. Header appearances
adapt to reported cell dimensions (wide, compact and stacked). The native
workspace still stores cell positions and spans in its existing shared layout;
independent portrait/landscape workspace positions are outside this change.

The normal package stays com.altabloh.autosmart and minSdk 21 / targetSdk 36.
Bluetooth status access on Android 12+ is optional, requested only via the
configuration screen. Status icons represent active Wi-Fi/mobile transport,
Bluetooth enabled state and GPS provider enabled state, not satellite lock or
Bluetooth device connection. Tapping them opens the corresponding settings
page. No always-running service is added.

## Verification

- Run `python3 scripts/check_header_widget.py` (structural regression check).
- Build `./gradlew :app:assembleDebug`.
- On the device, long-press an empty workspace cell, open Widgets, select
  AutoSmart Header, and drag it onto free cells. Complete the system widget
  binding dialog if prompted and save the configuration.
- Add a second instance and give it different colors/elements. Confirm that
  changing or removing one instance does not alter the other.
- Rotate the device; confirm independent appearance settings persist and the
  widget occupies cells in the native workspace. Move/resize and remove it as
  with other widgets. Check the smallest available spans.
- Tap all shortcuts; change Wi-Fi/mobile network, Bluetooth and GPS status,
  return to launcher and verify indicators. Deny the optional Bluetooth
  permission and confirm the shortcut still opens settings.
- Open app drawer and widget picker; confirm the header does not overlay them.
- Repeat on an API 21–30 device and on Android 12+ / API 36, including both
  orientations and a car display. Device-level checks remain manual until an
  emulator or real device is connected.
