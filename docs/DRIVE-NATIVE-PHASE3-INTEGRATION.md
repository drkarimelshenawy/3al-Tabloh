# Drive Mode Native — phase 3 shared service integration
Base: a6441872a03e3b90ae61dd2ce3ac7787f792ec47.

## What is wired
- Drive-only experimental dashboard remains on the existing service-owning Activity. The original navigation owner transfers its existing MapLibre view into the map widget, suspends it during window reparenting, and restores it on close; no new map renderer or route session is created for the dashboard.
- The native card shows the original route state, current maneuver, distance and progress; start and stop dispatch back to the original navigation owner, which validates revision, freshness and safety. Destination selection uses the original planner after closing the dashboard, thereby retaining existing routing, consent, saved-route, offline-pack and search behavior.
- MapLibre is not silently selected over Leaflet, and a new online map is not opened without previously accepted consent.
- Existing GPS/OBD data and actual media capabilities flow through the phase 2 adapter. The dashboard adds Previous, real artist/title, a clear trip phase without exposing statistics when disabled, and parked-only handoffs to the original trip manager and OBD diagnostics. The original components retain permission dialogs, vehicle selection, finish confirmation, session ownership and persistence.
- Entry via Drive settings or the original map toolbar is possible while parked even with an active trip; live editing still requires the strict existing edit guard. Independent Drive Native QA retains a design-only mode and a button to open the real Drive owner.
- AutoHome, AutoSmart, application identity and old Drive entry are unchanged.

## Validation and limits
- Existing Java layout model checks and targeted Node navigation/adapter regressions, including transfer in/out of the same route, stale revision refusal, park/motion checks, no online-consent bypass and no extra route request.
- Source-level check against Android API 36 and the existing MapLibre 13.5.5 libraries; generated R and Capacitor bridge signatures used as compile fixtures, not a complete Android Gradle build.
- No APK, GitHub Actions, emulator or physical Android trial for this batch.
- This is an opt-in integration step. The navigation session coordinator still runs in the existing WebView; moving it into a headless/native owner, replacing the original planner UI and device lifecycle/graphics acceptance remain separate work. Do not label the experimental mode a complete WebView replacement yet.
