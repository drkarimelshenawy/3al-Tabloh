# Android offline packs: empty install, explicit downloads

A fresh Android app contains no basemap tiles, offline place databases or routing
graphs. It contains small metadata catalogs and the engine only. Existing
offline packs and partially downloaded files are kept across upgrades. The
historic Cairo–Suez indicator is not a default offer on a fresh install; its
original manifest remains solely for installed/partial migrations and debug QA.

Manage packs from **Navigation settings → Offline maps**. **Map display** needs
PMTiles; this does not enable routing. **Offline search** is a separate place
index; it does not enable routing. **Routing roads** are Valhalla graph groups
and are larger. Both download bytes and installed bytes are shown when known;
temporary free-space requirements can be higher.

Statuses distinguish installed and partial from catalogue-only data. When
asked to verify a search or road pack, Android issues HEAD only for its manifest
and up to three catalogued chunks. This does not fetch the actual archive.
A missing item is not offered as downloadable; a connection error remains
unconfirmed and can be retried. Verification is a publication sample, not a
substitute for per-chunk SHA-256, the whole archive hash, storage checks and
the on-device validation probes that run on the actual download.

The lightweight saved route remains separate: it stores the computed route
and instructions and does not download basemap/graph/search archives. The
optional automatic-download Wi-Fi control is off on a fresh install; it must
be explicitly enabled. One may always download individual packs manually.

QA checklist: install clean; no pack network traffic at launch; open catalogue
with and without connectivity; confirm a verified pack, a missing pack and
a retryable timeout are clearly different; explicitly download and resume;
upgrade an older install with Cairo–Suez data and check it remains usable.
