# 3al-Tabloh Pro — Phase 01 QA and baseline

## Preserved starting point
- Private 1.1.3, version code 1010300, application com.altabloh.app, 87,910,779 bytes, SHA-256 630d168b15fe2a6e1afc0e3113e8a2ed35de8472c5edb81cedc7ea0eca811473.
- Tested app-source parent: 4efcfc29c2107ff411e21fe8a7b503ec90a0df90.
  Build workflow: 4e011bd629aee940ff570ff226fc4c7328f4480f. The separate
  backup/altabloh-before-pro branch and prior signed release remain unchanged.
- MyCar Pro reference was a static symbol inventory only. Its naming suggested
  separating rendering/lifecycle, status and media coordination; it cannot prove
  which renderer is active or how its runtime behaves. No assets, implementation,
  provider credentials or undocumented provider endpoints were taken from it.

## Observed gaps and changes
- Motion repeatedly scheduled animation when stopped; a bad GPS fix could pull
  the marker away from the current road and trigger route work. Rendering now
  holds at rest, preserves reliable heading, suppresses isolated jumps and keeps
  measured navigation position separate from the drawn position. Native dedupes
  stationary draw work. Actual physical latency and smoothness require QA.
- Provider timeouts depended on the underlying adapter respecting cancellation.
  Bounded requests now settle even for stalled fetch/decoding/configuration,
  preserve trusted provider labels, and leave the last verified route intact.
- Controls could overlap the planner at wrapped toolbar sizes; route wording and
  maneuvers were clipped on short screens. Positioning now accounts for measured
  toolbar height. MapLibre route contrast and street-name fallback were refined.
- Offline readiness previously conflated map and road files, and corruption or
  partial download could block repair. Separate readiness, date, package extent,
  storage and verified repair now surface. A bounding extent is not proof of
  coverage. Cairo QA remains removed; the existing paired package is not proof
  of full governorate coverage or ability to generate arbitrary downloads.
- TTS now has transient Android focus with release and stale callback protection.
  Full / alerts only / mute and existing preferences are preserved.
- Coordinate grammar is clearer; local, time-bounded recents only record a
  destination after guidance starts and have a clear action.
- Navigation settings now include a read-only diagnostics view and copy button
  with a fixed schema. No GPS coordinates, addresses, destinations, vehicle
  details, provider URL, raw logs or identity are exported. Measures indicate
  the current session only. The map setup timing is initialization work, not
  first rendered tile time; unknown/unavailable values are not reported as zero.

## Controlled performance evidence
20 identical 1 Hz stationary fixes, synthetic 50 Hz frame scheduler, actual
Leaflet tracking function before and after: scheduled animation frame callbacks
954 → 0; marker paint callbacks 955 → 20; move-end flushes 108 → 20.
This counts simulated work, not Android FPS, CPU, network or battery savings.
Browser scenarios use stubbed provider responses and synthetic GPS/geography.
Do not compare device timing across different phones, routes, cache, orientations
or connection conditions.

## Device acceptance still required
- Repeat the same stationary, low-speed, fast straight, roundabout and U-turn
  traces on the signed 1.1.3 and this candidate, at maximum and automatic zoom.
  Check for jitter, late turns, adjacent-road confusion, discontinuities and
  false reroutes; include GPS loss and restart, airplane mode, and a half-downloaded
  and corrupted package. Repeat both orientations, compact/full and Drive/AutoHome.
- Capture GPS/route timings and app resources at matched points with
  scripts/navigation-device-snapshot.sh. Measure cold first paint independently.
  Android window frame statistics do not measure MapLibre GPU FPS on their own;
  use a frame trace for native rendering. Report device, OS and sample duration.
  Measure battery/network over longer matched runs. Do not record personal routes.
- Verify Arabic voices with media playing over handset/Bluetooth, fast alert
  cancellation, navigation settings, re-centering and screen visibility.
- Verify the original-signed in-place upgrade with profile & completed native
  trip fixtures. Validate physical OBD, parking, sync and AppCore notifications
  separately; no real customer data or production rollout.
- MapLibre remains the target and Leaflet available. Do not switch default by
  policy, remove the fallback, or start phase 02 until device results are reviewed.

References: [Android dumpsys](https://developer.android.com/tools/dumpsys),
[MapLibre Android rendering benchmark](https://maplibre.org/maplibre-native/docs/book/platforms/android/benchmark.html),
[Android audio focus](https://developer.android.com/media/optimize/audio-focus).

### Package catalogue recovery

The Android-backed map settings distinguish an in-flight read, a catalogue read failure, and a successful empty catalogue. A failed or invalid first bridge response exposes a manual, keyboard-accessible retry; it is not reported as an empty catalogue. Retrying only rereads the index. It does not install a package, delete data, enable automatic downloads, or make new regional coverage available. A previously read index survives a transient progress refresh failure. The legacy browser bundle section stays independent.

Local QA: `node --test tests/navigation-guidance.test.cjs`. After preparing the web payload with `node scripts/build-pages.cjs && node scripts/prepare-android.cjs`, run `node tests/offline-package-catalog-browser.cjs` with local Playwright and Chromium. The browser fixture uses an isolated Android bridge double, not a physical Android acceptance test.
