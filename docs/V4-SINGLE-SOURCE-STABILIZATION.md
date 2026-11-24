# V4 single-source stabilization contract — 2026-11-24

## Canonical stabilization candidate
- Branch: `release/v4-single-source-stabilization-20261124`
- Initial exact SHA: `e874202cbe613f17f6c94aa7ec8d3db0bffdedfc`
- Source PR: [#44](https://github.com/drkarimelshenawy/3al-Tabloh/pull/44) (based on consolidated [#42](https://github.com/drkarimelshenawy/3al-Tabloh/pull/42)).
- This branch is a **release candidate staging point, not production, not main, and not yet accepted**.

## Verified blockers at initial SHA
- Two `JavaScript syntax and backup regressions` check runs on `e874202cbe613f17f6c94aa7ec8d3db0bffdedfc` concluded **failure**. Diagnose exact failed jobs and fix with regression tests before building/accepting APK.
- Do not assume older green CI applies to this SHA.

## One-source operating rules
1. Keep implementation on this stabilization line via reviewed commits/PRs. Do not merge untested divergent feature branches directly.
2. Preserve the integrated PR #42 features (Egypt vehicle bridge and maintenance, OBD Classic/BLE/USB/Wi-Fi, GPS, cockpit, trips, media, navigation, motorcycle model catalogue) and PR #44 UX work.
3. Generate `assets/app.js` reproducibly from the nine `src/app/*.part` fragments. Test the invariant and offline SW cache paths.
4. Prioritize: repair failing JS checks; verify migration/IndexedDB v6, encrypted backup/restore rollback; GPS opt-in/watch teardown/stale speed; OBD read-only safety; Android WebView intents and native notifications; 320/390/landscape AR RTL/EN; then Android assembleDebug/lintDebug and installable artifact.
5. Gate releases on **exact-HEAD** Web + Android CI, with device-dependent limitations explicitly listed. Do not block a stable trial APK solely for missing licensed motorcycle photography; retain safe fallbacks and attribution/rights status.
6. Do not reintroduce manual pothole/bump/road logs or expose unverified roadside numbers, OEM codes or MoCar secrets.
7. Never change `main`, production, or user data as part of stabilization without separate approval.

## Acceptance
Release status: **BLOCKED** until the two current failed JS checks are fixed and exact-HEAD build/test evidence is available. Hardware GPS/OBD, external WebView navigation and licensing remain explicit separate gates for public release.
