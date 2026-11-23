# V4 integration checkpoint — 2026-11-23 (motorcycle provenance)

Branch: `feat/v4-motorcycles-egypt-image-catalog-20261123`. This is a staging checkpoint, **not** a release or complete source audit. Current verified parent HEAD before this document: `eacb62b2e1dce79bd79f6fc0e84bbdf27556f4dd`.

## Evidence-linked coverage (subset, not complete inventory)

| Item | Evidence | State | Acceptance blocker |
|---|---|---|---|
| Egypt motorcycle research records | `assets/motorcycle-catalog.js`, `tests/motorcycle-integration.test.cjs` | PARTIAL | 181 IDs / 30 brands are staged; individual model/year market verification incomplete |
| Authentic model photography | `assets/motorcycle-catalog.js` photo map | BLOCKED_BY_SOURCE | 5 external attributed source references; 0/181 approved locally bundled model photos; exact model/year and redistribution checks outstanding |
| Brand logos | Research v2 assets (not fully licensed) | BLOCKED_BY_SOURCE | 30/30 verified redistributable official brand logos not established |
| Motorcycle vehicle-kind selection | `assets/motorcycle-ui.js`, `src/app/02-alerts-and-drawer.part` | CODE_COMPLETE_NEEDS_QA | Web/Android regression and actual WebView device QA required |
| Electric scooter fuel gating | `assets/motorcycle-ui.js` | PARTIAL | Vehicle editor handles electric selection; audit all fuel/maintenance/report flows before acceptance |
| Photo source and licence link | `assets/motorcycle-ui.js`, `tests/motorcycle-integration.test.cjs` | CODE_COMPLETE_NEEDS_QA | Preview now exposes a bilingual source link only for Commons File URLs, with `noopener noreferrer`; fresh HEAD CI and device check required |
| GPS speed and Android OBD | PR #37 / PR #34 | CODE_COMPLETE_NEEDS_QA | Not unified with this PR; physical GPS/ELM327 verification absent |
| Manual pothole journal / cancelled road notes | Explicit project exclusion | EXCLUDED | Must not be reintroduced |

## Current work and safety

The photo provenance improvement is functional: an attributed remote photo preview now offers a user-opened Wikimedia Commons source/licence page. This does **not** grant redistribution rights, bundle the photo offline, or certify the pictured year variant. A missing or failed image continues to show a clearly labelled fallback. Existing IndexedDB v6 records are untouched; no migration, production deploy, or main merge.

The preceding HEAD `25f637cb1eedf99c8a56154826df3d1a9ab0ccf9` passed Web data safety checks in [run 45165509076](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45165509076). The new commits need their own CI confirmation; Android APK/lint and physical WebView are not certified for this branch.

Next: check latest-HEAD Web/Android CI, investigate any failure; verify licensed exact photos and real logos brand by brand; audit electric-only fuel flows; safely reconcile PR #37 with PR #38 without losing Egypt bridge, OBD, GPS, or navigation.
