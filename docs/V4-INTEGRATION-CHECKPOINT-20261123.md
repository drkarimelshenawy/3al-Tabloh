# V4 integration checkpoint — 2026-11-23 (verified repository state)

This is a **limited, evidence-based checkpoint**, not an archive-complete porting inventory or hardware acceptance certificate.

## Exact repository evidence

- PR #35: `feat/v4-cockpit-navigation-20261122`, HEAD `27521472dbf04986c9fa2a181b2e897bdff86afd`, draft/open when inspected. PR base: `feat/v4-unified-tabloh-mocar-20261122` at `a1fde306d56634aaced7364c55964f9c7f481578`.
- GitHub Actions associated with that exact HEAD: [run 45100489755](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45100489755), **completed/success**. This proves the workflow result only; it does not establish device QA or every Android workflow result.
- PR #33 and PR #34 were also open/draft at inspection. Comparing PR #35 branch to PR #33 branch yielded **11 ahead / 115 behind** in the PR #33 direction. This is a divergence count, **not** a safe merge plan. Comparison reports overlapping edits to `assets/app.js`, `src/app/01-foundation-routing.part`, `src/app/03-access-and-vehicles.part`, `src/app/04-maintenance-ui.part`, `index.html`, `sw.js`, Android plugins and tests.
- Source coverage evidence: `docs/FEATURE-PORTING-COVERAGE.md` records older `app-extraction.zip` and `tabloh-rebuild-resources.zip` findings, but those source archives were **not independently reopened in this checkpoint**. Do not infer complete inventory or ownership/licensing from that document.
- PR #33 evidence: `docs/V4-MOCAR-TOOLS-UX-FIX-20261122.md` describes a discoverable `#/tools` entry from drawer/home/cars/maintenance, compact maintenance controls, and compact add-car form. These are **branch-specific claims**, not verified as integrated into PR #35.

## Limited functional acceptance matrix (not the full source inventory)

| ID | Origin/evidence | Kind | Status | Missing acceptance gate |
| --- | --- | --- | --- | --- |
| M08 local audio/MediaSession | `cockpit/local-media.js`, `tests/cockpit-local-media.test.cjs`, PR #35 | functional | PARTIAL | Android WebView/media notification/head-unit real-device QA |
| M10 external directions | `cockpit/index.html`, `tests/cockpit-navigation.test.cjs`, PR #35 | functional | PARTIAL | Android WebView external-app handoff on device; not internal GPS |
| M-OBD Wi-Fi/Classic/BLE/USB | `cockpit/obd-transports.js`, Android bridge plugins, PR #34/#35 | hardware functional | CODE_COMPLETE_NEEDS_QA | Adapter-by-adapter read-only device tests, error handling and permission checks |
| Egypt vehicle bridge/smart maintenance | `assets/egypt-vehicle-bridge.js`, PR #34 | functional + external data | PARTIAL | Preserve bundle registration; validate official vs estimated schedule provenance |
| Tools navigation and compact forms | `docs/V4-MOCAR-TOOLS-UX-FIX-20261122.md`, PR #33 | functional UI | PARTIAL | Reconcile source parts and rebuild bundle; verify routes and 320/390px screenshots |
| MoCar theme thumbnails | `docs/V4-MOCAR-TOOLS-UX-FIX-20261122.md` | static assets | PARTIAL | Rights clearance and actual theme behavior; thumbnails alone are not themes |
| Automatic trips | `docs/FEATURE-PORTING-COVERAGE.md`, `trips/phone/CarPresenceService.java` (reported archive path) | functional | NOT_STARTED | Native opt-in background lifecycle, permissions, battery/privacy and device QA |
| Optional launcher/external app control | MoCar migration objective | functional | NOT_STARTED | Supported Android head-unit APIs, permissions, safe fallback; no Android Auto/CarPlay claim |
| Manufacturer-specific DTC and tow numbers | `docs/FEATURE-PORTING-COVERAGE.md` | external content | BLOCKED_BY_SOURCE | Verified model/ECU mapping, license and current provider/phone verification |
| Removed pothole/road diary | explicit product decision | excluded | EXCLUDED | Must not be restored |

**Count for the ten scoped rows only:** ACCEPTED 0; PARTIAL 5; CODE_COMPLETE_NEEDS_QA 1; NOT_STARTED 2; BLOCKED_BY_SOURCE 1; EXCLUDED 1. These counts **must not** be described as total migration coverage.

## Next safe execution

1. Re-fetch PR #33/#34/#35 heads and compare at execution time. Preserve `assets/egypt-vehicle-bridge.js`, package build inclusion, service-worker registration and all four read-only OBD paths.
2. Reconcile `src/app/*.part` source before regenerating `assets/app.js`; do not overwrite generated output by copying an older bundle. Bring `#/tools` discoverability and compact car/maintenance forms into one integration branch with targeted tests.
3. Run `verify:bundle`, `check`, `test`, `build:pages`, `build:android:web`, Android assembleDebug/lint and 320/390px mobile smoke on the **same HEAD**; inspect run conclusions individually.
4. Keep IndexedDB v6 and production/main untouched. Real OBD hardware, WebView media handoff and launcher/device tests remain mandatory before acceptance.
