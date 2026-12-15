# Navigation PRO • Egyptian district pilot • 2026-12-15

The complete parent tree and rollback point is ce77dc90f29f2cbb839b0c34699b831a506f49df on feat/altabloh-promax. Revert this change on the same branch with [skip ci] to roll back without rewriting history. Remove optional packs in navigation settings first if storage reclamation is needed. No changes to signing, app identity, account data, default provider or renderer.

## Data and use

Open navigation settings → Egypt • places and roads. Select search or roads independently. Use roads selects an installed motorcar graph. Return online and road removal remain under Downloaded maps. The Garage database must have been initialized by opening the main app. Offline searches use saved indexes without sending typed text or coordinates. Online search and map consent remain separate from local suggestions. Search-only results expose coordinates when offline without a map. Select a loaded road pack before requesting offline routing.

| Central footprint | Search records | Directed graph edges | Search bytes | Graph bytes |
| --- | ---: | ---: | ---: | ---: |
| Raml Station | 5229 | 5687 | 80698 | 73990 |
| Smouha | 3837 | 4715 | 53144 | 59954 |
| Tahrir | 5296 | 5714 | 78716 | 70244 |
| Mansoura | 16237 | 16347 | 190692 | 184571 |
| Aswan | 2500 | 10926 | 36007 | 118026 |

These are small rectangles, approximately 2.3 × 2.2 km for search and 1.5 × 1.6 km for roads. Actual bounds are in assets/egypt-districts.js. Search counts include addresses and repeated street segments. A way uses its middle vertex for search, which can differ from the entrance. Area and route filters suggest intersecting search footprints, using roughly 500 m margin for a route. They do not generate missing tiles, join graphs or guarantee end-to-end coverage. The route list is memory-only. Select each leg while parked. It uses the existing route engine from the current position without transmitting future stops.

Data © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1.0/), [attribution](https://www.openstreetmap.org/copyright). The derived databases in assets/offline-regions remain under ODbL 1.0. Source [Geofabrik Egypt](https://download.geofabrik.de/africa/egypt/egypt-261214.osm.pbf), MD5 bc3dfb3e739e15a3b0aef2c9c19329a6. Rebuild from repo root with Python 3.12, osmium 4.4.0 and `python scripts/build-egypt-districts.py egypt-261214.osm.pbf`. The compiler preserves source access tags and passes restrictions to the existing bounded motorcar compiler. Partial ways are omitted. Road signs prevail. These graphs have no live traffic, complete street guarantee or motorcycle profile. The new pack URLs are same-origin, outside the SW precache. APK builds copying assets may include all 946042 compressed bytes. Installed searches are replaceable Cache Storage entries, roads use the existing settings database. Integrity uses manifest SHA-256, not a new signing authority. Range resume requires server ETag and partial response support. No binary delta patching.

## Reference inspection

Inspected nested APK entries and CRCs in the supplied archives. HorizonNav-public had 621 entries including 22 GLBs, Mapbox and a Valhalla wrapper. No Egyptian road extract was present. The optional Leaflet Horizon symbol uses the XZ silhouette of assets/models/arrow.glb (SHA-256 aea9f88d806821c46e4aa14f367034d33e4dcd8e891615c4644ea3041c00d915), projected from indexed triangles and recolored. MapLibre keeps its native arrow when that choice is active. Manual zoom retention is opt-in. CarMate had 1003 entries including style sheets and glyph PBFs. MyCar Pro had 1414 entries including a world basemap. No proprietary SDK binaries, radar features or external keys were shipped.

## Local verification and comparison

- Node 24.24.0. `node --test tests/navigation-guidance.test.cjs tests/district-search.test.cjs` passed 52 of 52. The existing 45 also passed on the parent. Checks include graph endpoints, bounds, pack digests, rejection of corruption, synthetic ETag/Range resume, addresses, bilingual queries, typo handling, proximity, corridor clipping and lane evidence.
- `python3 tests/offline_compiler_test.py` passed 3 of 3.
- With Playwright and Chromium available run `TABLOH_TEST_SITE=. TABLOH_CHROMIUM_EXECUTABLE=/path/to/chromium node tests/navigation-districts.cjs`. Set SHOTS to an existing directory for screenshots. Passed both Design Studio links, Drive 412×870 Arabic and AutoHome 900×430 English, each light and dark. The test seeds an empty Garage schema, installs both Raml packs, reloads, disables connectivity, reorders and removes stops, selects the saved roads and searches for the pharmacy. Service workers were blocked. This is a local partial checkout with branch-pinned navigation files, not an Android build or deployed cold-start PWA test.
- Local comparison for “صيدلية الطيبي محطة الرمل” with 10 warmups and 100 timed calls using performance.now in Node. Parent localRoadResults over 1517 road name records returned zero hits (median 13.03 ms, p95 16.42 ms). The new prebuilt in-memory index over 33099 records returned صيدليات د. أسامة الطيبي (median 2.40 ms, p95 4.77 ms). Dataset and algorithm both change. Excludes installation, indexing, UI debounce, rendering and networking. Neither path requires a paid API.
- For each graph, 25 deterministic pairs used nodes[3*i] and nodes[length-1-5*i]. Trips over 200 m numbered 14, 7, 12, 3 and 7 respectively in table order. Other pairs include disconnected sections and short trips. Each graph produced at least one connected route. This does not establish field reliability.
- Visual review of Raml uncovered a hidden-map resize offset. Corrected the centering and added day/night road outlines and bounded street labels. Labels hide during active following. Lane arrows are limited to a confirmed first intersection at the maneuver with explicit single indications within 600 m. No inferred lanes.

## Remaining acceptance work

Governorate and regional boundaries, full tile coverage, graph stitching and delta updates, multi-leg optimization, motorcycle routing, wider bilingual POI coverage and sustained memory, battery and frame timings remain open. The Studio link opens the actual settings, not a new live map editor. Existing vehicle, OBD, trip, media and backup flows were not recertified here. Verify Android WebView, native MapLibre, physical GPS and voice, mobile storage eviction, native resource updates, real-world routing, long journeys, multi-stop guidance, installation through the deployed SW and on-device cost and backup behavior before full release. No production deployment or merge.
