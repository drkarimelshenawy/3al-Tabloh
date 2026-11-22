# MoCar feature adaptation — Android-first phase 1

Date: 2026-11-22
Development branch: feat/v4-mocar-cockpit-phase1-20261122
Base: feat/v4-egypt-market-android-first-20261122 @ 62c6e074e2af0af313857ce660f0ab80b6c53ee8

## Source-evidence boundary
The user supplied "MoCar_V40.43_Transfer_Kit_COMPLETE.zip", a previously summarized APK extraction archive.
A read of the uploaded ZIP was attempted, but the archive bytes were unavailable to code inspection in this execution environment, despite appearing in the file listing. **No file or image from that archive is claimed to be copied or verified here.** Previous extracted inventory totals and behavior claims are unverified in this phase; no compiled Android bytecode, credentials, certificates, backend URLs, or proprietary image assets are imported.

## Implemented original standalone module
- Responsive car-display cockpit at cockpit/ available from vehicle profile. Android-first, shares the same public web asset tree and offline package as the existing app.
- Six selectable display layouts: panorama, focus, split, compact, retro and zen.
- Six color palettes, persistent 12/24-hour clock preference, live device-local clock and date.
- Four user-configurable in-app shortcuts from a strictly allowed set: home, garage, trips, diagnostics, roadside and Egypt research catalog.
- Strict preference normalization and malformed-storage resilience. Settings use an isolated localStorage key; existing IndexedDB v6 and user vehicle records are neither read nor modified.
- Native Android Back on the standalone cockpit subpage returns to the main app.
- Unit and Android-bundle contract checks, offline cache and Pages packaging. No new permissions.

## Deliberate non-capabilities
- Dash-speed is **not live** until there is a verified GPS or OBD hardware source. The view displays a dash and a clear warning, never simulated readings.
- This is **not** an Android Home/Launcher replacement, Android Auto, CarPlay, Bluetooth connector, music player, weather provider, offline navigation-map engine, or remote MoCar integration. These are distinct future native modules requiring implementation and real-device safety QA.
- No automatic vehicle diagnostics, ECU commands, private user-data upload, third-party servers or reverse-engineered executable code.

## Verification and release gates
CI: npm run verify:bundle; npm run check; npm test; npm run build:pages; npm run build:android:web; Android Capacitor debug APK workflow. No production deployment or merge to main. Screen-reader, Android WebView launch/navigation, landscape Android head-unit, update/data-preservation and in-car hardware tests require physical-device QA. This development preview is not certified for use while driving.

## Next safe porting stages
1. Inspect and security-scan the real transfer ZIP (resources provenance, rights, network endpoints, credentials) once its bytes can be inspected.
2. Rebuild only approved visual assets/themes with a license and attribution decision; avoid blindly copying third-party logos, fonts and imagery.
3. Define native Android launcher entry points, PackageManager visibility policies, media session integration, and head-unit compatibility without claiming Android Auto support.
4. Build read-only OBD Bluetooth Classic/BLE/Wi-Fi/USB transport adapters and explicit test matrix per device. No unsafe ECU commands.
5. Add optional, sourced weather/location/map and device notifications after permissions and data privacy design have been reviewed.
