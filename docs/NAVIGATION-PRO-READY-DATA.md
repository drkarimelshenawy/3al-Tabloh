# Navigation PRO • Reusing ready-made Egypt data

Base commit `8a832dfe43c67b230cd55d464ba33f6534293c4d`.

| Function | Reuse candidate | Integration status |
| --- | --- | --- |
| Vector basemap | [Geofabrik Egypt Shortbread MBTiles](https://download.geofabrik.de/africa/egypt/) (ODbL-1.0) | Matches the native offline style family. Governorate exports copy original tiles. |
| Governorate outlines | [geoBoundaries gbOpen Egypt ADM1](https://www.geoboundaries.org/api/current/gbOpen/EGY/ADM1/) (ODbL-1.0, OSM/Wambacher) | 27 areas from snapshot EGY-ADM1-46179711. |
| Places | [Overture Places](https://docs.overturemaps.org/guides/places/) | Candidate for separate POI packs. Preserve release and per-source notices and licenses. Areas already covered by the existing OSM search index remain available. |
| Routing | Existing Valhalla Mobile and approved Cairo–Suez package. [routing.earth Egypt](https://routing-earth.com/graphs/egypt) has a prebuilt graph. | Egypt-wide graph access requires a provider account and key, and compatibility with the embedded engine must be verified. Existing Cairo–Suez stays available where its hosted package is configured. |

Protomaps provides another ready-made OSM basemap with a different schema. Keep Shortbread here because the existing offline renderer already uses its layers. BRouter also publishes ready-to-use routing segments, in its own format and 5° grid. The existing Valhalla Mobile integration cannot use those files directly.

## Map export

Use Python 3.12, Shapely 2 and optionally go-pmtiles 1.31.2. Use the full MBTiles archive published for the specific Egypt snapshot and the [pinned simplified GeoJSON](https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/EGY/ADM1/geoBoundaries-EGY-ADM1_simplified.geojson). Retain upstream license and attribution when redistributing outputs.

```sh
python scripts/split-egypt-shortbread.py egypt-shortbread-1.0.mbtiles EGY-ADM1.geojson egypt-governorates --pmtiles pmtiles
python scripts/split-egypt-shortbread.py egypt-shortbread-1.0.mbtiles EGY-ADM1.geojson greater-cairo --region EG-C --region EG-GZ --region EG-KB --pmtiles pmtiles
python scripts/split-egypt-shortbread.py egypt-shortbread-1.0.mbtiles EGY-ADM1.geojson alex-area --bbox 29.87 31.17 29.97 31.24 --max-zoom 13 --pmtiles pmtiles
python tests/egypt_shortbread_test.py
```

The exporter keeps complete source tiles intersecting the selection. Tile content at boundaries can extend beyond the selected polygon. The output manifest records actual tile counts, zooms and checksums. Its geographic bounds describe the selection, with no guarantee that the source archive has a tile at every location. Lower the zoom cap for a smaller map. Existing exports cannot be overwritten. A failed conversion exposes no completed export.

These are map-only exports for QA and provisioning. The current native package catalog accepts matched map and routing artifacts and verifies their digests and coverage. Keep using the repository's existing `benchmarks/offline-egypt/pack-corridor-release.py` for full pairs. Use separately verified coverage before exposing a package as navigable. No source binary, credential or attribution change to the installed app is needed for this preparation step.

## Local verification

- Geofabrik input retrieved 2026-12-15. SQLite quick check reported ok for the 267,268,096-byte source. SHA-256 `3888aee79d0890d9dfad5c89ec2f1e59e2fcb580cfa319f40b86db3218ca0e6f`.
- All 27 governorate PMTiles passed go-pmtiles verify. The independent files total 176,811,161 bytes and reference 192,212 tiles including shared boundary and low-zoom tiles. Cairo, Alexandria, Dakahlia and Aswan individually use 16,516,836, 6,356,091, 9,258,076 and 8,737,704 bytes.
- Greater Cairo, Giza and Qalyubia together exported 9,534 tiles and 36,111,019 bytes. A custom Alexandria rectangle capped at zoom 13 exported 26 tiles and 741,265 bytes. Both passed verification.
- Existing navigation/search tests passed 52/52 and road compiler tests passed 4/4. The new subset regression checks the correct TMS row, untouched tile bytes, attribution, output digest and repeat export protection.
- The existing Cairo–Suez map and graph files reconstructed from local release chunks matched the current GitHub manifest hashes. These checks do not certify new offline routing, app installation or full field coverage for the 27 basemaps.
- Host Valhalla 3.9.3 ran on the existing Cairo–Suez extract with no network input. On the tested endpoints it returned 142.017 km in one leg. Adding a public Cairo waypoint returned 144.143 km in two legs, for both auto and motorcycle costing. Host support does not enable either additional UI option in the deployed app.
