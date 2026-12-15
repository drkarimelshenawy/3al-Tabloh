# Independent offline search runtime checkpoint

Base e2c9c8c829ceca1e62ef1099fd05baa397696238. The prior 27 map files remain independent.

- TripDataInstaller and TripSearchQuery: standalone Java regression suite completed 21 assertions against a local HTTP server and normalized Arabic/English inputs; tested source was committed at e2c9c8c829ceca1e62ef1099fd05baa397696238.
- TripSearchStore reads trusted embedded tabloh-search-sqlite/1 manifests, downloads verified compressed chunks to app-private storage, validates the SQLite/FTS4 schema and counts, opens the installed index read-only, runs bounded parameterized literal MATCH queries across installed governorates and returns genuine coordinates.
- Native bridge and navigation settings expose separate search catalog, download/pause/remove and offline results. Only real search manifests under offline-search-data/<id>/manifest.json are embedded. With no manifests the catalog is empty; no synthetic data or false production coverage.
- Runtime source and JavaScript syntax reviewed. Android SDK not available here; native compilation, device SQLite behavior, browser rendering and production acceptance remain unverified.
- Source acquisition blocked in this container by DNS (Geofabrik and Cloudflare failed). Need an external build environment with licensed Egypt OSM extract and pinned boundaries. Prepare the indexes with scripts/prepare-egypt-search.py, then publish chunks under pages-maps/offline-data/<id>/ on the data branch and copy verified manifests only under offline-search-data/<id>/ on this branch.
- Independent graph installer can reuse TripDataInstaller, but graph runtime/composition, genuine graph acquisition and cross-governorate validation remain open. Do not claim nationwide routing. Existing Cairo–Suez stays unchanged.
- No changes to Cloudflare configuration, repository privacy, Main or GitHub Actions.
