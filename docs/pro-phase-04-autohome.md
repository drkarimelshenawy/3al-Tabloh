# Pro Phase 04 — AutoHome: layout checkpoint

Base: `8a21b3bcf974d767d4c5373f078929f8a82f4b0e` (source of signed private QA 1.1.6). Backup: `backup/altabloh-before-pro-phase-04`. Phase 03 in-place upgrade and real Android device testing remain open. No distribution, Android signing changes or version bump in this checkpoint.

## In this commit

- AutoHome settings → Home layout: choose Original interface, Automotive Classic, Smart Dashboard, App Launcher or Minimal Home. The original remains the default. Preview is live but not saved until Apply. Android cockpit Back cancels instead of leaving the screen. The layout selector is locked when driving is detected.
- Layout presets use the same DOM nodes, media, vehicle, cards, navigation and app drawer. Existing favorites, folders, vehicle selection and profiles are untouched. App Launcher opens the existing Android app drawer rather than enumerating apps twice. In Smart Dashboard, a custom navigation slot can still show the previously selected card.
- New layouts do not show the live compact map by default. The map action in Classic and Smart uses the existing full navigation screen. Compact native renderer checks are scoped to visibility, not routing or GPS state. Drive Mode appearance is unchanged.
- No new Android permissions, background starts, external services, images, or downloaded executable code.

## Verified

Browser smoke script: serve the checkout root on port 8787 (or set TABLOH_TEST_ORIGIN), then run `node tests/pro-autohome-layout-browser.cjs` with Chromium and Playwright. Arabic and English, 390×844, 1024×600, 320×568 and 800×480. Covers all four previews, retained legacy nodes, Back, save/reload, existing drawer handoff and motion lock. Only the browser was exercised; SDK permissions, native application enumeration, launcher-role switching, route persistence across activities and hardware services were not tested. Works with no test vehicles or trip history; snapshots are not Android captures.

## Remaining before sign-off

Audit the existing launcher role and app-launch settings on Android, extend grid/folder/card customization and confirm persistence; review standby, clock modes, optional map, layout editor, onboard permissions, interface/device lock distinction, rotation, diagnostics and OEM background-start limits. Review day/night/AMOLED layouts and native insets. Measure performance on a device and try in-place upgrade, Android Home/Back and use alongside navigation, media, OBD and trip recording. Use a consolidated QA build when ready. Phase 05 stays behind this checkpoint's next work, not this commit alone.
