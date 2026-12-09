# Native Navigation 1.0.9.8 — first development stage

The work starts at `816c369ba8cd7635c61046bdc4db045ec104ee31`, the released 1.0.9.7 navigation stability head. Its 1,111 tracked blobs were verified against GitHub before editing. Package ID remains `com.altabloh.app`, and the Android app generator derives version code 1000908. The benchmark has a separate package and cannot open or upgrade the real app's data.

## Provider and integration inventory

| Component | State in this branch | Conditions for product adoption |
| --- | --- | --- |
| [MapLibre Native Android](https://maplibre.org/maplibre-native/android/examples/data/rendering-engine/) | OpenGL ES artifact pinned to 13.5.5 in the isolated benchmark. Local and online styles share a single MapView. | BSD-2-Clause and bundled third-party notices. Require comparable Android device timing, memory, and lifecycle results before connecting the cockpit. |
| [OpenFreeMap](https://openfreemap.org/tos/) | Liberty and Dark online styles in the benchmark. A dedicated User-Agent and four concurrent requests in the benchmark. | Public endpoint currently requires neither account nor API key and has no SLA. Offline downloads require each user-initiated download to remain within 3,000 tiles, 50 MB and four concurrent requests, with a unique app User-Agent. No OpenFreeMap tile downloads are enabled in this branch. Respect OpenFreeMap, OpenMapTiles and OSM attribution. |
| [OpenRouteService](https://giscience.github.io/openrouteservice/hosted-api-restrictions) | GeoJSON adapter and fallback logic exercised with fixtures. The existing cockpit uses its original OSRM endpoint and locally installed graph. | A project-authorized HTTPS backend and verified free quota are necessary to connect ORS. Keep provider credentials on that backend. Respect limits on distance and alternatives, honor Retry-After, and fail closed at quota exhaustion. |
| [OSRM](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server) | Existing endpoint retained for current functionality. No new traffic destination enabled in the cockpit. | New native routing needs an authorized endpoint, appropriate attribution and rate policy. Demo availability and suitability for product load need separate validation. |
| [Photon](https://github.com/komoot/photon/blob/master/README.md#demo-server) | Existing explicit search with request abort, short cache, Arabic and English queries, nearby results ranked on device and no extra location transmission for destination text search. | Apache-licensed software. Public service is best effort and throttles extensive usage. Consider an authorized hosted instance for product-scale volume. |
| [Valhalla Mobile 0.6.6](https://github.com/Rallista/valhalla-mobile/releases/tag/0.6.6) | The MIT-licensed Android library is a candidate. Valhalla 3.9.3 built the Egypt and trip graph proofs on a Linux host. The cockpit still uses its existing local directed-graph router. | Verify the Android AAR ABIs, 16 KB page alignment and graph compatibility with the Mobile release's embedded Valhalla 3.9.2. Measure memory with one reusable native actor. |
| [Egypt OSM data](https://download.geofabrik.de/africa/egypt.html) | Existing licensed bounded Cairo graph reused and verified. Separate roads-only vector source generated reproducibly from it. | Egypt-wide MVT and routing tiles need their own import pipelines, attribution and ODbL distribution terms. Geofabrik's experimental Shortbread tile archive uses a different schema and needs a matching style. |

No billing profile or API credential is required by the benchmark or stored in this source. Route failure never creates a straight-line driving route. Upcoming instructions and speed stay unavailable for Android coarse-only permission, even when a provider reports a small accuracy radius. The known route and map can survive lost internet or GPS. Existing background trip recording and OBD remain independent.

## Offline trip behavior delivered

When a verified catalog region can contain every route vertex plus the selected margin, the trip preview offers the package and its manifest size. Profiles reserve 500 m, 1,500 m, or 3,000 m, with 1,500 m selected initially. It reuses an already installed covering region. The existing Range/ETag transport saves verified partial downloads and installs them through an IndexedDB transaction. Proactive downloads and package updates require a user action. The existing map can show installed local road geometry when online tiles are unavailable, and calculated routing can fall back to a covering installed graph. With no suitable installed road network the app retains the last valid route or reports that no new route is available.

The Cairo input is dated 2026-11-30 and covers `31.22,30.025,31.26,30.065`. The real compressed routing file is **1,147,586 bytes**. The benchmark vector source has **25,480** unique road segments, with **1,262,822 bytes** of GeoJSON or **241,578 bytes** compressed. The pair totals **1,389,164 compressed bytes**. These sizes apply only to the Cairo fixture. The separately generated vector source contains roads and no full basemap of buildings, labels or POIs. The existing graph's local search covers its available road/place-index records only. Cairo–Suez has no through-route package in the app's catalog. Partial reuse between arbitrary packages requires a joined graph, and Wi-Fi-only binding requires a downloader that can prove the active Android network.

## Verification levels

- Host tests cover normalized routing, provider timeout and rate limiting, stale result cancellation, reported coverage/bytes, storage behavior, coarse-only permission, and installed-graph routing. Use `npm test` and `python3 tests/offline_compiler_test.py`.
- The isolated Android benchmark records actual first fully rendered frame, renderer CPU timing, frame statistics and memory. `benchmarks/native-map/run-emulator.sh` exercises the network-disabled Cairo vector source and OpenFreeMap. Its results describe emulator rendering only.
- Make the final engine selection only after running the original release and an integrated Native candidate on the same physical phone or head unit, with the same trip, screen dimensions, camera inputs and cache conditions. Capture p50/p95 frame time, dropped frames, map ready, CPU, GPU, PSS and battery. Verify return from AutoHome, native GPS loss and recovery, OBD, media, trip recording and upgrade over the original-key APK with data present.
- The production navigation still uses the established web renderer. Preserve that path until the native lifecycle and same-device comparison pass. There is no signed 1.0.9.8 application APK or AppCore publication as part of this benchmark.

## Local before/after evidence

Same Chromium 146 runner, 800 × 480, five synthetic replays per build, mocked HTTP tiles and fixed GPS replay. Values are medians. These timings do not characterize Android map display speed or FPS.

| Measurement | 1.0.9.7 | 1.0.9.8 |
| --- | ---: | ---: |
| Expanded map with first mocked tile | 40.9 ms | 35.5 ms |
| Synchronous processing of 120 repeated route summaries | 2.9 ms | 2.8 ms |
| Browser location watches per replay | 1 | 1 |
| Hidden map pan, resize, and marker updates | 0 | 0 |
| Summary geometry builds per 120 updates to the same route | 1 | 1 |

Node baseline 700 passed and 1 skipped. Candidate 707 passed and 1 skipped. The browser layout matrix passed 25 combinations, and the functional browser suite installed the real historic Cairo graph from the trip preview, resumed it with HTTP Range, routed locally, and reused it across screens. This suite uses browser-controlled network/GPS and does not verify physical Android behavior.

## Egypt host package verification

The full Egypt graph and the independent Shortbread vector source were prepared on Linux. Local-only Valhalla calculated Cairo–Suez at 142.644 km and Alexandria–Aswan at 1,092.097 km. Each Cairo–Suez subset reproduced the full graph's route geometry. One nearby reroute from a separate start point returned 143.007 km. Five warm actor requests gave a 47.82 ms route and 52.24 ms reroute median on Linux. They are not Android timings.

| Download (decimal MB) | Vector PMTiles | Compressed route graph | Total |
| --- | ---: | ---: | ---: |
| Cairo–Suez economy | 4.58 | 47.61 | 52.19 |
| Cairo–Suez balanced | 7.31 | 47.61 | 54.92 |
| Cairo–Suez extended | 8.98 | 47.61 | 56.59 |
| Egypt source area | 224.17 | 258.85 | 483.02 |

Package totals, installed size and SHA-256 fingerprints are recorded in [the Egypt package evidence](../benchmarks/offline-egypt/evidence-2026-12-09.json). The direct test inputs use Geofabrik data, outside OpenFreeMap tile downloads. The app does not download these archives yet. Live Photon requests returned Arabic results for Cairo railway station and English results for Cairo Tower. An explicit Arabic language override returned HTTP 400, so search now sends the original Unicode query without that parameter. The current OSRM endpoint returned HTTP 200 and a real 143.094 km Cairo–Suez route in one attributed QA request. Offline search was not validated for the new Egypt data.

The Cairo–Suez PMTiles and Valhalla route were rendered in Chromium in all four day/night and portrait/landscape settings. The test only allowed loopback requests to the local vector archive and style. It verified visible vector roads and route geometry in each view. Shortbread styles are in [the benchmark style module](../benchmarks/offline-egypt/shortbread-style.js). The test intentionally omits offline glyph and POI indexing from the render proof.

## Android QA and release status

[GitHub Actions](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/48197865918) compiled the separate MapLibre OpenGL benchmark successfully. The emulator process exited before ADB saw a device. It reported about 6,540 MB of free space against 7,373 MB required for its Android userdata partition, even with the smaller requested disk setting. The boot loop was cancelled. An earlier runner also reported the repository's Actions artifact quota as exhausted. No Android screenshot, native timing, or emulator-routing result was obtained from these runs.

No physical test device was attached for this change. Comparative native/legacy FPS, energy, memory, lifecycle, location and trip recording remain unverified on a physical Android device. The native renderer is therefore confined to the separate benchmark. Drive Mode and AutoHome take the shared web navigation and download fixes in this branch. Their final native layout, cockpit camera integration, foreground/background unified location and wider offline downloads are open.

Generated Capacitor configuration was verified for `com.altabloh.app`, `1.0.9.8` and Version Code `1000908`. The app has no signed 1.0.9.8 APK and its in-place Android data upgrade has not been run. AppCore's release list has no 1.0.9.8 entry. General distribution, app notifications, billing, and production merges were not performed.
