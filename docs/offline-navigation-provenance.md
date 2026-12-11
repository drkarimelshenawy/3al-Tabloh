# Navigation data and service provenance — 2026-11-30

## Historical road-only QA package (retired)

`assets/offline-regions/cairo-centre-qa.roads` was a gzip-compressed, directed, turn-expanded road graph derived from actual OpenStreetMap data. It is not a tile cache. It is no longer offered or bundled. Existing user-installed copies are not removed by the update. The paired Cairo–Suez data under `offline-data/` is separate.

- Region: limited central Cairo QA area, **not Cairo governorate or Egypt coverage**.
- Bounds: west 31.220, south 30.025, east 31.260, north 30.065.
- OSM snapshot timestamp: `2026-11-30T04:12:34Z`.
- Source: Overpass public API, query `[out:json][timeout:90];(way["highway"](30.025,31.220,30.065,31.260);relation["type"="restriction"](30.025,31.220,30.065,31.260););(._;>;);out body;`.
- Compiler: `scripts/compile-offline-roads.py`; Python standard library, deterministic graph schema `tabloh-offline-roads/1`.
- SHA-256 compressed package: `1c17224fd4e4018942a6b85494181702bffaf6e11824212632ef29c041733be2`.
- Compressed 1,147,586 bytes; expanded 7,114,081 bytes; 44,482 vertices, 97,676 edges, 3,655 road name entries.
- Two supported via-node restrictions compiled; three participant ways excluded conservatively for unsupported restrictions.

**Attribution: © OpenStreetMap contributors.** Data available under [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/); [OSM copyright and attribution](https://www.openstreetmap.org/copyright). The distributed derivative database is offered under the same ODbL license. Source data can be obtained from OSM/Overpass; the compiler remains in the repository. OSM data has no warranty. Do not infer road legality or vehicle suitability beyond its source tags.

Compiler filters motor access, access barriers, oneway and turn restrictions. Conservative limits are height 2m, width 2.1m and weight 3.5t, not a configurable truck-routing product. Conditional/unsupported restrictions exclude participating ways instead of silently ignoring them. Missing tags, incomplete OSM coverage and roads outside the boundary can prevent routes or make routes incomplete. No live traffic, lane guidance, full offline POI database or raster street basemap is included. Offline search indexes local road names. Offline display includes the local road graph, calculated route and current position; online raster basemap is unavailable in airplane mode. Offline route calculation, maneuvers and progress do not require that basemap.

Actual package verification (not simulated road data): from longitude/latitude `[31.2357,30.0444]` to `[31.24,30.05]`, local engine returned approximately **1591.14m**, reverse **933.58m**. Historical browser verification downloaded this package, interrupts/resumes with HTTP Range, validated its digest, installed it into existing settings, and calculated the route. No physical driving acceptance is implied.

To supply additional regions, obtain appropriately licensed bounded OSM extracts, compile with the included tool, gzip the JSON graph and add a same-origin catalogue entry with exact sizes/SHA-256. Import accepts the validated graph format. Regional acquisition is not automatic bulk harvesting. Expanding to every governorate and refreshing published snapshots remains a data-operations task; it is not enabled by this legacy compiler alone.

## Online providers

User explicitly enables public online services in the navigation panel; requests disclose coordinates/search text to the selected services. No paid subscription or private credential is enabled.

- Leaflet 1.9.4, BSD-2-Clause; vendored code and license in `assets/vendor/leaflet`.
- OpenStreetMap raster tiles: [standard tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Visible attribution, normal interactive requests only; no bulk download/offline prefetch. Native User-Agent identifies the application. Honor upstream HTTP caching. Public endpoint has no SLA.
- Photon geocoding: [upstream service description](https://github.com/komoot/photon). Explicit searches only, no bulk index download; public demo availability is not guaranteed.
- OSRM public demo: [usage policy](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server); route/reroute requests are bounded, no traffic claim, no SLA. Example real online request returned `Ok`, **1576.6m** for the same endpoints. Public API failure leaves external Maps/Waze available.

A paid/contractual provider, larger offline data pipeline or service-hosting deployment needs a separate operational decision. None was activated. Browser and native speech synthesis use installed platform voices; unavailable voices/languages are reported instead of claiming speech succeeded.
