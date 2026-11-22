# Android-first feature batch 1 — Egypt vehicle directory
2026-11-22 | Branch: feat/v4-egypt-market-android-first-20261122
Base: 82317f1be9ccdbd97af99c10a33760775681553b

## Delivered as source, awaiting CI and device QA
- Reuse the prior reviewed **Egypt market research preview** inside the Android-first source: 55 makes, 300 model names, 9 with source-evidenced year 2025, 33 year 2026, and 258 without an evidenced year in that scope.
- Search, filters, source links, read-only cards; entry points from first vehicle onboarding and vehicle profile.
- Integrate separate subpage in Pages and Android WebView, including native Back and PWA offline precache.
- Never claim that a source URL proves variant/engine/transmission fitment or the present availability of a vehicle for sale. Approved OEM maintenance schedules: **0**. No automated OEM reminders.
- Keep the original garage choices (88 makes/1,713 records), manual entry, IndexedDB schema v6, local backups and production origin untouched.
- The research JSON is a public redacted snapshot. No raw internal research worktree, car data or private documents are included.

## Acceptance gates
Run `npm run verify:bundle`, `npm run check`, `npm test`, `npm run build:pages`, `npm run build:android:web`. Verify Actions explicitly after push. Real Android startup, Back, offline and user-data continuity must be tested before public release. No merge to main or Firebase deploy.

## Later feature batches
Motorcycles with safe data-model evolution; Bluetooth Classic/BLE/USB OBD read-only interface with physical hardware tests; dated and sourced Egypt fuel prices; user-invoked WhatsApp share; native notifications; car-market news, specification comparisons and prices based on confirmed sources.
