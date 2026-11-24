# V4 integration checkpoint — 2026-11-24 (PR #44)

This is an evidence-bound checkpoint, not a release certificate. Target: **ع التابلوه**, not the retired **تابلوه** application.

## Git ancestry and conflict resolution

- PR #42: `feat/v4-consolidate-pr39-pr40-pr41-20261123`, HEAD `59f0a818ebf3b59879f7a058c59e2de454cfa833`.
- PR #44: `fix/v4-unified-vehicle-ui-ux-20261123`, examined HEAD `2d6354df518c9b0445577eab70a3b9340fcc05b3`, base = PR #42 branch.
- GitHub compare: **ahead 51, behind 0**, merge base = PR #42 HEAD. Thus the two heads do **not** need a manual conflict-resolution merge as of this checkpoint; #44 already inherits #42. Do not cherry-pick #42 into #44 or merge into `main`.
- The comparison includes vehicle UX, motorcycle UI, bilingual catalog search, Android notifications, and standalone-shell regression tests. Keep all nine `src/app/*.part` fragments synchronized with `assets/app.js`.

## Coverage checkpoint (not a claim of complete source inventory)

| ID | Kind | Evidence / implementation | Status | Acceptance gap |
| --- | --- | --- | --- | --- |
| V4-01 | Feature | PR #42 / PR #44 ancestry and compare | CODE_COMPLETE_NEEDS_QA | Exact-HEAD Android APK + real-device regression |
| V4-02 | Feature | `src/app/01-foundation-routing.part`, `assets/motorcycle-ui.js`, `tests/v4-vehicle-ui-bilingual.test.cjs` | CODE_COMPLETE_NEEDS_QA | RTL 320/390px and physical-device usability |
| V4-03 | Catalog data | `assets/motorcycle-catalog.js`: preliminary 30 brands / 181 models | PARTIAL | Verify Egyptian availability, years, exact model identities |
| V4-04 | External photographic assets | Model-exact locally bundled, rights-cleared photographs | BLOCKED_BY_SOURCE | Obtain model/year evidence, original file, license, author, attribution, redistribution permission and checksum; last documented accepted count **0/181** |
| V4-05 | Brand assets | Five local SVG brand logos documented in PR #39/#42 | PARTIAL | Verify redistribution and trademarks; source/rights for remaining 25 brands |
| V4-06 | Feature | Electric-scooter petrol-refill guard in PR #39/#42 | CODE_COMPLETE_NEEDS_QA | Real-device navigation and persistence QA |
| V4-07 | Hardware feature | Foreground GPS / read-only OBD in PR #40/#42 | CODE_COMPLETE_NEEDS_QA | Android device + real adapters (Wi-Fi/Classic/BLE/USB), no ECU writes |
| V4-08 | Data integrity | IndexedDB v6 and existing restore pathways | PARTIAL | Cross-version backup/restore and rollback testing |
| V4-09 | External content | OEM maintenance and towing contacts | BLOCKED_BY_SOURCE | Source-matched OEM documentation / verified contact consent |
| V4-10 | Feature | MoCar media, optional launcher, automatic trips | PARTIAL | Capability/permission audit, implementation and hardware QA |
| V4-11 | Source audit | Older Tabloh/MoCar APKs and extraction archives | BLOCKED_BY_SOURCE | Confirm access to original archives in current environment and inventory individual features |

Statuses use the task's canonical set: NOT_STARTED, PARTIAL, CODE_COMPLETE_NEEDS_QA, ACCEPTED, BLOCKED_BY_SOURCE, EXCLUDED. **ACCEPTED: 0 of 11 checkpoint rows**; this is not a complete feature count for either source app.

## Current CI and safe next action

- Web data safety checks for inspected PR #44 HEAD: run [45301206413](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45301206413) completed **success**. This does not prove a signed or field-tested APK.
- Next: verify Android workflow on the exact newest SHA, rebuild and inspect APK artifact, run RTL/320/390px smoke; add only photographs with verified model/year and license evidence, preserving an explicit fallback for unverified assets.
- No production deployment, no `main` merge, no schema migration, no pothole diary, no unlicensed copied media.
