# Consolidated V4 Android branch — 23 Nov 2026

## Purpose
PR #41 is already occupied by a remote model-photo fallback fix on top of PR #40. This consolidation branch starts from PR #41 HEAD `31dce49c727950e3fe6db065462b06759ec7a76c`, which contains PR #40 (GPS, OBD, navigation/media and the 181-model Egyptian motorcycle catalogue). The compatible code changes of PR #39 were selectively ported into the new branch; do not replace the GPS-side Android or WebView files with older copies.

## Coverage merged from PR #39
- Electric scooter refuelling protections in routing, service form, data-write guard, home shortcut and action sheet.
- Motorcycle-specific profile and photo-input labels.
- Five local vector manufacturer marks from the sourced Simple Icons project (BMW, Ducati, KTM, Suzuki, Vespa); existing third-party marks may require brand/trademark licensing checks before public distribution.
- Explicit PWA offline cache entries for those marks, while preserving GPS, cockpit and all original PWA/Android module assets.
- Electric/brand regression test suites and regenerated `assets/app.js` from all nine application source parts.

## Preserved from PR #40 / PR #41
- User-initiated foreground Android GPS speed after runtime consent, no fabricated measurements.
- Wi-Fi/Classic/BLE/USB OBD read-only implementation, local media and navigation features, Android WebView module routing.
- PR #41 failing-photo fallback that labels the remaining image as a generic illustration.
- IndexedDB v6 and existing vehicle records: no schema migration or production write.

## Not finished
- 0/181 fully bundled authentic, model/year-matched, license-cleared local model photos. Five remote Commons provenance references are conditional, not offline media coverage.
- 25/30 motorcycle manufacturer marks still lack verified bundled logos; five local ones have vector sources but distribution rights/trademark branding require review.
- Physical Android device QA for signature-compatible upgrade, GPS, OBD transports, and standalone module Back not yet performed.
- This is a development/debug APK candidate, not a signed stable production release.

## Required CI and acceptance
Run `npm run verify:bundle`, `npm run check`, `npm test`, `npm run build:pages`, Android mobile smoke at 320/390px, `assembleDebug`, `lintDebug`, then inspect the actual APK artifact at the exact consolidated HEAD. If CI fails, keep PR in draft and fix; never merge main or publish automatically. Keep all other data and integration PRs intact.
