# Device QA Fix Batch 01 — 2026-11-30
Baseline c17e6cc9ab0c2fccc85ef16ff642f2eaa206acc2; screenshots portrait/landscape AutoHome + Drive.
## Source fixes
- Replace transparent vehicle-card overlay with a separate visible Garage action; bound vehicle text, selector, logo and photo in explicit grid tracks; allow scrolling rather than clipping; restore portrait sensor controls and contained favorites.
- Dedicated trip tracking panel, linked from Drive and navigation, with journal link. Correct runtime deep link.
- Make navigation preview open the real panel (not a live map), report missing map and required activation explicitly.
- Surface Garage load failure and guard stale async photo/list results. GPS and OBD use Capacitor native-platform detection in addition to injected flag.
## Acceptance still open
Test real Android taps, 360x780/780x360 and wider layouts, Garage selection while trip or OBD active, GPS permission and freshness, OBD Classic/BLE/Wi-Fi, online/offline maps, trip foreground notification and screen lock, launcher HOME/settings, hidden apps biometric, Smart Media/HONOR. Source changes do not establish device success. No identity, signing, data migration, release or production policy change. No claim that all 22 items are fixed.
