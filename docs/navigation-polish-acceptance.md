# Drive Mode — navigation polish acceptance

Do not treat browser fixtures, recorded fixes, or mock providers as an Android
installation, measured frame rate, or proof of safe real-world use.

- **Motion, priority:** use the same route and recorded fixes for Leaflet and
  MapLibre, on a straight section, a U-turn and a roundabout. Run each at manual
  maximum zoom, and repeat while tapping +/−. Check that the marker and camera
  stay synchronized, manual zoom is respected, and the display stops extrapolating
  when no fresh position is available. Repeat with both orientations.
- **Resume:** switch to another app, return, rotate twice, and force a WebView
  recreation without killing the trip. Do not resume active spoken guidance from
  a stale or off-route fix. Confirm Stop Guidance clears the saved session.
- **Map choices:** same place, zoom, and OpenFreeMap style in official demo and
  Android. Verify flat vs tilted vs dimensions of buildings in central London,
  then repeat for the intended area. Use equal settings to compare; building
  data coverage varies. No new renderer runs beside the currently selected one.
- **Map card:** eye toggles schematic/live map for either renderer, not the
  legacy panel. Fullscreen corners are gold and enter or leave only the full map.
- **Search:** test real arrival addresses on Android, including دمنهوء, دمنهور,
  أبوالمطامير, الاسكندريه, محطة شيل and house number ١٢. Exact hits above
  alternatives; wrong house numbers must never masquerade as exact. Repeat in
  the side sheet and fullscreen in both orientations.
- **Audio and messages:** full voice / alerts only / mute, persists after reopening;
  Android Back closes choices before leaving map. Play music throughout. Check
  turn, confirmed reroute, low-quality GPS, recovery and arrival without duplicate
  banners. Alerts cannot invent incidents or live traffic.
- **Offline:** distinguish route offer, catalogued paired map+road packages and
  previously saved packages. No legacy Cairo QA binary in build. For each real
  package check size, individual pause, resume, background and deletion. For a
  covered area check tiles and offline rerouting independently in airplane mode.
  A coverage bounding box alone does not constitute verified coverage. Do not
  claim any arbitrary governorate or selected area can download until a licensed,
  verifiable paired geographic source serves it.
- **Release:** no forced migrations, deleting saved downloads, production merge or
  distribution. Verify signed upgrade and data preservation before providing any
  target build for road tests or AppCore.
