# Sovereign Automotive implementation
Baseline: d7bcb4bb30fe62118623ae0630e4a863575af321. Branch and PR #52 unchanged.
Version 1.0.5.0. Official and QA identities remain com.altabloh.app / com.altabloh.app.qa.

## Source
- cockpit/sovereign-ui.js: shared presentation reuses existing live controllers, preserves the original detail panels and event listeners.
- cockpit/sovereign-ui.css: original token-based instrument artwork, dock, media/navigation widgets, responsive layouts, eight theme and eight scene treatments.
- cockpit/drive-apps.js: local favorite toggle; app inventory remains on device.
- cockpit/drive-design-studio.js: default restores Sovereign/Horizon (Drive) or Sovereign/City (AutoHome).
- cockpit/index.html: loads original source components; no concept bitmap backgrounds.
- package.json/sw.js: syntax gate and cache revision 61.

## Behavior
One clock; no synthetic speed, map, media spectrum, vehicle health, or trip readings.
Navigation opens existing destination controls; media uses the actual local audio element.
GPS/OBD status controls expose the real controller messages through accessible names and open diagnostics.
Garage summary reads existing IndexedDB stores in readonly mode only if the database already exists. No database upgrades or writes.
Favorites are up to six local package/name entries, toggled through the device app drawer.
Drive and AutoHome native entry/exit logic is preserved.

## Executed verification
144 DOM behavior assertions passed, zero failures: Drive/AutoHome x Arabic/English, modal navigation, Escape close, single clock, dock actions, absence of synthetic speed, eight theme/scene application, favorite persistence and removal.
JavaScript syntax checks passed for new presentation and modified app drawer.
These are DOM/source checks, not browser rendering or Android acceptance.

## Mandatory visual QA blocker
Chromium was absent. Playwright download failed; official Debian Chromium was then downloaded successfully, but process startup failed because the execution environment refused socket creation (Operation not permitted). Cloud browser could not connect to the local preview server. Consequently no before/after screenshots or rendered size/contrast results were produced. Do not describe the six requested screen sizes as visually passed.

Portable visual matrix (24 screens, both modes/languages and six sizes):
- Install Playwright in an isolated QA dependency directory.
- Serve repository root with a static server.
- Run scripts/automotive-visual-qa.cjs with NODE_PATH pointing to QA dependencies and optional CHROMIUM_PATH / QA_URL.
It records screenshots, runtime errors, horizontal bounds and dock bounds; then checks opening navigation. Review screenshots manually for typography/contrast.

DOM reproduction: install jsdom in an isolated QA dependency directory; run JSDOM_PATH=/absolute/path/to/jsdom node scripts/automotive-dom-qa.cjs.

## Android build
From the clean existing branch checkout: bash scripts/drive-termux-qa.sh
The existing script fetches fast-forward and generates a side-by-side QA APK without installation.
No Android build, new on-device test, production publish, or merge was performed in this task.
Device-only follow-up: confirm HOME lifecycle, real GPS and ELM327 readings, media playback, launch installed favorite, safe insets and hardware Back.
Remaining gaps: rendered visual validation, QA APK compilation/device acceptance, native phone-call dock shortcut, dock rearrangement, live trip summary. These are not certified by the presentation implementation.
