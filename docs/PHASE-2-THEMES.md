# Phase 2 · initial theme selection and visual inventory

Baseline e4e50304a8613dfd0c8d0e3c5e4b0bcb3e45ac86. Review build only. Visual parity targets retired. See [project acceptance](PROMAX-VISUAL-REFERENCE-GATES.md).

* CarMate: 32 landscape and 32 portrait launcher previews, 17 scenery WebPs, 6 font files and OFL notice. Existing 32 theme IDs and layout grids retained. Keep photographer attribution with any scenery used.
* MyCar Pro: 22 theme and 11 wallpaper thumbnails. The existing intake includes manufacturer/model artwork and masks. Thumbnails are not full-resolution wallpapers.
* Horizon: 22 navigation GLBs. Keep simplified navigation geometry out of realistic Garage previews.
* Retained existing AutoHome widgets, real clock, speed sources, drive gauges, Garage assets and appearance persistence. The 24 other CarMate designs and six legacy themes are reachable through the full library. Existing selections still resolve.
* Featured set balances pale, dark, warm, botanical and sport designs with different card arrangements. The four new proposals reuse tested grids and instrument renderers. Suggested layouts are opt-in. Original design references still require owner review.

## Raw comparison (%)

Arabic, 810×398 and 541×902 viewports. Compare only 800×296 and 531×800 stages. Full area, channel tolerance 8. Fixed GPS fixture. Reference data state unverified. Scores measure pixels including different content and do not certify visual equivalence. Chromium in a partial source checkout, not a packaged Android build. Small differences between runs may be capture variation.

|Theme|Base wide|Base tall|Review wide|Review tall|
|---|---:|---:|---:|---:|
|alpine|29.51|35.69|29.54|35.71|
|amber|35.78|37.03|—|—|
|app-amber|35.56|38.97|—|—|
|app-carmate|37.10|46.44|37.10|46.44|
|app-cockpit|28.69|37.99|—|—|
|app-copper|38.90|29.98|38.90|29.98|
|app-emerald|32.77|44.42|—|—|
|app-ice|31.99|40.07|—|—|
|app-ivory|29.91|39.65|—|—|
|app-lime|36.59|38.38|—|—|
|app-rose|43.54|46.85|43.54|46.85|
|app-ruby|30.40|43.53|—|—|
|app-silver|44.69|50.15|—|—|
|app-violet|46.20|52.60|—|—|
|aurora|36.07|44.43|36.07|44.45|
|blueprint|36.23|40.17|—|—|
|dark|46.43|52.25|—|—|
|ember|34.83|45.79|—|—|
|forest|38.15|48.05|—|—|
|lagoon|33.57|44.64|33.57|44.64|
|light|32.51|36.98|—|—|
|mint|33.82|33.64|—|—|
|mono|43.83|49.82|—|—|
|ocean|27.32|42.30|—|—|
|pearl|30.26|44.41|—|—|
|pitlane|34.67|45.78|34.70|45.79|
|signal|37.47|32.12|—|—|
|stone|35.53|40.79|—|—|
|summit|33.94|46.92|—|—|
|sunrise|41.21|42.35|—|—|
|terracotta|41.19|46.15|41.19|46.15|
|violet|35.50|30.37|—|—|

## Reproduction

Run from repository root with Node, Playwright and installed Chromium. Set TABLOH_CHROMIUM_EXECUTABLE to the browser path if needed. For Termux use a compatible local Chromium and Playwright environment. No Actions required.

```sh
TABLOH_TEST_SITE=. TABLOH_CAPTURES=shots node tests/phase2-themes.cjs
TABLOH_TEST_SITE=. TABLOH_MATCH_CARMATE=1 TABLOH_CARMATE_CAPTURES=baseline node tests/promax-carmate-autohome-browser.cjs
python3 scripts/promax/promax_visual_matrix.py CarMate.zip baseline
```

The first test checks selection and archive access, suggested layout, seven card bounds and minimum dial size in both orientations and light/dark on four designs. Drive also exercises switching between existing panels, route priority, signal loss and a synthetic GPS reading. Reference comparisons are optional diagnostics. Remaining work includes native review, performance profiling, source alignment and final visual approval.

## Hybrid Drive

Choose Drive Mode, an original theme (Titanium, Neon Pulse, Crystal or Egyptian GT), Hybrid and the theme gauge. Saved custom Hybrid arrangements retain the existing layout. Changing gauge preserves the selected instrument. Navigation takes priority during guidance. The speed source service owns freshness and source selection. The numeric display continues past the 200 km/h scale. No new preferences or sensor subscriptions are required. Choose another layout to exit. For code rollback revert the change and advance the offline revision.
