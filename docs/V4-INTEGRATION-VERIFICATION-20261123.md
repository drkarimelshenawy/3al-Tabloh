# V4 exact-HEAD integration verification — 2026-11-23

This checkpoint is tied to **4dd1a5a4078d2110a2ae6fd0449699646746ab98** (PR #42, draft), not to earlier PR #39/#40 builds.

- Web data safety checks: **SUCCESS**, run [45216391293](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45216391293).
- Android Capacitor Debug APK: **SUCCESS**, run [45216391414](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45216391414).
- Android debug APK artifact **14838892328**, uploaded on this exact SHA; this is a CI artifact, **not** a signed production release or proof of device compatibility.
- Android npm lockfile artifact **14839221890**. These artifact IDs identify archives, not APK SHA-256 hashes.

## Acceptance ledger (evidence-based; do not promote without QA)

| Item | Evidence | State | Blocking validation |
| --- | --- | --- | --- |
| 30 motorcycle brands / 181 research models | `assets/motorcycle-catalog.js`; `tests/v4-pr39-pr40-pr41-consolidation.test.cjs` | PARTIAL | Model/year/market provenance audit |
| Real local motorcycle model photographs | 0/181 locally bundled in previous audit | PARTIAL | Exact model/year match, redistributable license, local assets, fallback QA |
| Motorcycle logos | Five local SVGs: BMW, Ducati, KTM, Suzuki, Vespa | PARTIAL | 25 brands without accepted local assets; verify rights/provenance |
| Electric scooter fuel exclusion | `src/app/01-foundation-routing.part`, `03-access-and-vehicles.part`, `08-service-workflows.part` and automated tests | CODE_COMPLETE_NEEDS_QA | Android WebView + restored legacy data |
| GPS foreground speed | `cockpit/gps-speed.js`; Android geolocation dependency | CODE_COMPLETE_NEEDS_QA | Real GPS hardware, permission denial and lifecycle |
| ELM327 transport support | Unified integration branch (Wi-Fi, Classic, BLE, USB) | CODE_COMPLETE_NEEDS_QA | Real adapters, read-only protocol behavior and permissions |
| IndexedDB v6 preservation | Nine-part bundle parity test and `VER=6` | CODE_COMPLETE_NEEDS_QA | Backup/restore and migration regression on devices |
| APK installation/update compatibility | Debug artifact exists | BLOCKED_BY_SOURCE | Stable authorized signing identity and real-device update QA |
| MoCar launcher/media/head-unit features | Existing porting plans, not validated as complete in this checkpoint | PARTIAL | Source-by-source functional audit and device capability tests |

**Scope:** this ledger is a verified incremental checkpoint, not an exhaustive source-archive inventory. Missing archive rights, real hardware, and original media licenses remain blockers. No ECU writes, production deployment, `main` merge, or user-data migration authorized.

**Next execution:** inspect current PR #42 HEAD and CI again, then acquire and validate licensed exact-model photo assets in batches; add a provenance manifest and offline tests before counting any image as bundled. Preserve PR #41 fallback and PR #39 electric safeguards. 
