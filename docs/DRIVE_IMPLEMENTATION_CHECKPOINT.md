# 3al-Tabloh Drive Mode / AutoHome — implementation checkpoint (2026-11-29)

## Canonical names
- Main application: **3al-Tabloh**.
- Optional Android HOME alias: **3al-Tabloh AutoHome**.
- In-app driving experience: **3al-Tabloh Drive Mode**.
- Name changes never change Android application ID, signatures or garage data.

## Baseline verified from GitHub
- Branch: `feat/unified-source-foundation`, package `1.0.5.0`, Android ID `com.altabloh.app`.
- Shared Web/Android source, built by `scripts/build-app.cjs`, `scripts/build-pages.cjs`, `scripts/prepare-android.cjs`.
- Existing reusable `cockpit/` modules: six layouts, six palettes, 4 customizable app-internal shortcuts, GPS foreground speed (opt-in Android only), Maps directions handoff, local-file audio player, experimental Wi-Fi/Bluetooth/USB OBD.
- Existing vehicle maintenance, trips, roadside, diagnostics and garage modules stay the source of truth.
- MoCar inventory of 170 *catalogue entries* is source reference, not 170 working features.
- The existing cockpit is a genuine preview, not a verified full system launcher; existing OBD is read-only and needs hardware testing.

## Implemented on this branch
1. Optional Android `HOME` activity-alias pointing to the existing MainActivity, without modifying the ordinary `LAUNCHER` entry.
2. On HOME intent, navigate the offline native WebView to the existing cockpit; when HOME is delivered to a reused Activity, do the same via `onNewIntent`.
3. `TablohDrivePlugin` reports which package is selected as HOME and opens the Android-owned HOME preference screen. It never installs, assigns defaults or claims privileged permissions.
4. An Arabic/English settings panel appears in the *existing* cockpit. On browsers it explicitly says HOME selection is unsupported; the cockpit continues to work in-app.
5. The native patch runs as part of `scripts/configure-android.cjs`, supports `--check`, and is idempotent.
6. Focused source tests in `tests/drive-launcher.test.cjs`.
7. Original responsive Drive Hub with GPS/OBD status mirrored from existing elements, direct controls for navigation, media, OBD and GPS, and safe links to trips, roadside, vehicles and maintenance. Source in `cockpit/drive-hub.js` / `.css`; test in `tests/drive-hub.test.cjs`.
8. Offline service-worker precache includes every new Cockpit resource; current cache revision is r58 without raising APK version.
9. Native on-device app drawer displays only packages exposing MAIN/LAUNCHER, with local search, user-initiated launch, no QUERY_ALL_PACKAGES, and a clear Web fallback. Native plugin, `cockpit/drive-apps.js`, Hub shortcut and scoped manifest visibility are version-controlled.

## Design Edition v1.0 — 2026-11-29
- Eight **original** premium CSS visual identities: Sovereign Navy, Carbon RS, Pearl Day, Aurora EV, Heritage Analog, Desert Rally, Pure OLED, Nebula Glass. See `docs/DRIVE_THEME_BIBLE.md`.
- Eight **spatial** layout scenes: Horizon, Navigator, Pilot, City, Heritage, Minimal, Portrait, Ultra-wide.
- `cockpit/drive-design-studio.js` is an opt-in local-only theme and layout selector using scoped `3al-tabloh:drive:design:v1` preferences. Missing/invalid value keeps prior Cockpit look. No legacy data migration or clearing.
- `cockpit/drive-design-studio.css` adds original decorative miniature previews, layout geometry, wide-short head-unit split layout and reduced-motion support.
- `cockpit/index.html` now exposes Drive Studio and `drive-hub.js` opens its panel. Existing six layout and six palette controls remain available.
- `tests/drive-studio.test.cjs` verifies 8+8 presets, data isolation, source/CSS/offline references.
- `sw.js` precaches the two new files, cacheRevision **58** and package version remains **1.0.5.0**.
- `scripts/drive-termux-qa.sh` / `docs/DRIVE_TERMUX_RUNBOOK.md`: QA-only local build instructions, no production release/sign/install.
- Connector-based checks confirmed parseable new JS, 8+8 unique presets, scoped preference reads/writes, all four new cockpit assets and service worker revision consistency. **This is not a full runtime/CI PASS.**

## Deliberately not represented as complete
- Android Auto integration, Android Automotive OS, automatic boot/background location, embedded navigation, cross-app media control and customized third-party app icons.
- Real-device HOME picker availability, Activity recreation and session restoration, Android 16 head-unit compatibility, GPS/OBD hardware readings, safety gating.
- New APK or a signed release; no Web production deployment.

## Verification observed
- GitHub connector file review and JavaScript syntax parsing succeeded for new JS source and tests. Direct source checks confirmed HTML and service-worker references for all four new cockpit assets, and matching cache revision r58. Manual source checks confirmed app-internal routes, opt-in HOME settings, and no fictional sensor readings in Drive Hub.
- GitHub Actions check for the earlier commit reported failure; job-step list returned empty and job log download failed. Root cause **unknown**. No full `npm test`, `npm run build:android:web`, Java compilation or signed APK verified. Do not present this PR as release-ready.

## QA / release gates
1. Run `npm run check && npm test && npm run build:android:web`.
2. Generate and configure Android in the documented order. Verify that `scripts/configure-drive-launcher.cjs --check` passes after configuration.
3. Compile `assembleDebug` and inspect the merged Manifest for both `LAUNCHER` and optional `HOME` entries.
4. Install test build on a compatible Android head unit/emulator, choose Drive via Android Home settings, verify HOME navigation, switch to original HOME, verify normal app launch and back behavior.
5. Confirm current user's IndexedDB remains intact across update; compare release signing certificate with installed build, increment versionCode only when preparing verified deliverable.
6. Run regression tests for Web/PWA, offline, RTL/LTR, accessibility, service-worker and AppCore functions before merge.
7. Do not copy MoCar executable code, fonts or unlicensed visual assets to the distribution.

## Architecture recommendation
Continue enhancing the existing `cockpit/` module and directly link it to the current garage, maintenance, trips and diagnostics stores. A premium Drive Home, app launcher drawer, native MediaSession and safety mode should be separate, verified follow-on changes rather than copying incomplete MoCar modules.
