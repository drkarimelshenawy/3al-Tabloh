# Automotive V2 — source-level repair checkpoint (29 Nov 2026)

## Evidence and target
The user-provided, **real Android QA screenshots** of the previous build show:
- A stacked, card-heavy Drive screen with a large speedometer and excess empty space.
- Landscape collisions, favorites/media clipping and an oversized Dock.
- AutoHome looking too much like Drive instead of a usable HOME launcher.
- An installed-app drawer rendering 250 plain names with no device icons.
- Local-file-only media, absent quick phone access, and insufficiently legible Android status icons.
- A separate, oversized first-entry confirmation instead of a paired AutoHome / Drive portal.
The user also supplied two **ChatGPT-generated visual concepts**. These are aspirational references only; they are not source code, real maps, live sensors or screenshots of the app.

## Repairs committed on PR #52, feature branch only
1. `cockpit/automotive-v2.css` is a late-loading override. It gives **different** layout hierarchies: Drive is instrument-first, AutoHome is app/favorites-first. Stable grid areas and small-screen/short-head-unit breakpoints allocate room for the Dock without fixed overlay.
2. `cockpit/sovereign-ui.js`: AutoHome has its own primary quick-launch center (Apps, Navigation, Media and native Phone) instead of a duplicate driving speedometer. Reuses existing real navigation and local-media controllers.
3. `cockpit/drive-apps.js`: on-device, searchable app drawer renders 36 entries per batch with explicit “load more,” lazy native icons and favorite toggles. Prevents eagerly rendering 250 textual rows and loading hundreds of icon bitmaps at once.
4. `src/native/android/TablohDrivePlugin.java`: scoped `getAppIcon` produces a 64px PNG in process for launchable, visible apps only (no QUERY_ALL_PACKAGES); `openDialer` opens the Android system dialer without direct call permission; `setChrome` adjusts status-bar icon contrast.
5. `src/app/01-foundation-routing.part`, `src/app/02-alerts-and-drawer.part` and bundled `assets/app.js`: main menu “AutoHome & Drive Mode” opens a paired hub. Drive requires a dedicated confirmation; AutoHome Setup goes to the genuine HOME settings panel, while Preview does not claim to activate the launcher. OBD tools are retained on the separate `#/module/cockpit?garage=1` route.
6. `assets/app.css`: styles the dual entry hub and accessible confirmation in light and dark app themes.
7. `cockpit/drive-runtime.js`: open HOME settings from the hub; apply and release status-icon contrast during native driving sessions.
8. Offline cache moves from r61 to r62 and explicitly includes the new CSS.
9. `tests/automotive-v2.test.cjs` protects source contracts. `scripts/automotive-visual-qa.cjs` was enhanced to capture 24 rendered viewport screenshots **and fail on card overlap, clipped content, horizontal overflow, dock clipping, or JS errors**.

## Verification / limits
Source review and code-path checks establish that the files were committed, the app bundle matches its ordered fragments, modified JavaScript parses, route wiring is present and the PWA cache includes new CSS. These are **not** visual or Android hardware test results.
No new APK was compiled in this ChatGPT session; no screenshot of the V2 code from Android has been observed.
The Playwright visual suite is an executable test plan, but **it has not passed on the actual V2 branch in this session**.
Native icon, dialer, status bar and Android HOME behavior require recompiling QA and testing on a real supported device.
No release signing, versionCode increment, production deployment, package ID change or garage DB mutation was made.

## Still incomplete — do not mark the product finished
- Native Android media-session integration for controlling third-party players; existing local-file media remains.
- Contact-directory/quick-dial screen with explicit runtime permission policy; `openDialer` opens the phone UI but is not an in-app contacts database.
- Embedded real-time map navigation (existing navigation uses an external maps handoff; do not render fake route maps).
- Real GPS location/speed, actual ELM327 OBD readings, phone landscape safe-inset measurements and OEM HOME chooser behavior must be verified independently.
- Desktop/head-unit rendering QA for 360x800, 393x873, 800x480, 1024x600, 1280x720, 1920x720 across both modes and languages; visual regression results pending.
- User-ordered Dock editing, actual current-media status and live trip summary.

## Next QA
Run from an up-to-date clean checkout on Termux:
```bash
cd ~/AlTabloh-FinalQA-ri1djv/repo
git switch feat/3al-tabloh-drive-launcher-20261129
git pull --ff-only origin feat/3al-tabloh-drive-launcher-20261129
bash scripts/drive-termux-qa.sh
```
Build emits an isolated QA APK (`com.altabloh.app.qa`) in Downloads after package verification; no auto-install. Do not uninstall the production app or use real production accounts/backend writes. Reopen QA Drive/AutoHome in both rotations, inspect the 24-view visual matrix when a Playwright-compatible environment is available, and validate native icons/dialer. The previous screenshots belong to an earlier build and must not be used as visual proof for this new code.

Do not merge PR #52 or claim finished ULTIMATE acceptance before the above gates pass.
