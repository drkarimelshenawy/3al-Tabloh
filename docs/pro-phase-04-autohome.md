# Pro Phase 04 — AutoHome initial device QA

Base: `8a21b3bcf974d767d4c5373f078929f8a82f4b0e` (signed private QA 1.1.6 source). Backup: `backup/altabloh-before-pro-phase-04`. This is a private checkpoint, not final Phase 04 acceptance.

- Settings → Appearance: original interface remains the default, with four separate layouts and live draft preview. Classic and Smart add card reordering and compact sizes; the original card content picker is reused, and hidden slots clean up instead of re-mounting another renderer.
- Clock face, date and 12/24-hour settings reuse the clock already running in AutoHome. Smart mini map is optional and reuses the existing location/renderer; showing the card does not enable online tiles.
- The drawer reuses native app enumeration/opening. Its AutoHome preferences cover responsive columns, names, and choosing the current, alphabetical or favorites-first order. Existing favorites and folders retain their storage keys.
- Safety: optional in-app touch lock is separate from Android's existing device lock. Standby inactivity is opt-in and requires a recent stationary reading, foreground, no active guidance and no active trip. Vehicle standby reuses a local Garage picture when already available; otherwise it shows the clock. The existing double tap, manual entry and clock faces remain.
- Android code audit: standard HOME intent filter + existing [RoleManager.ROLE_HOME](https://developer.android.com/reference/android/app/role/RoleManager) prompt with settings fallback. App visibility stays limited to existing launchable apps. The touch lock does not use [DevicePolicyManager](https://developer.android.com/reference/android/app/admin/DevicePolicyManager), does not lock Android or alter default HOME, and can exit through Back. OEM background-launch and system lock support are not implied.

## Verification and limits

Browser smoke: run `node tests/pro-autohome-layout-browser.cjs` with Playwright and Chromium. The test starts its own loopback server (or uses `TABLOH_TEST_ORIGIN`); set `TABLOH_CHROMIUM_EXECUTABLE` when using an installed Chromium instead of Playwright’s bundled browser. Four viewports in Arabic and English, including original, preview, Back, reordering/size, optional map card, clock style, saved state on reload, touch lock, drawer settings and safety gates. The test also exercises stale GPS and trip recording before standby. Native launcher API is mocked for the drawer. Twenty-five targeted Node tests passed on the candidate for HOME configuration, Back, shortcuts, AutoHome cards/themes and standby. Browser screenshots are not Android screenshots. The original-layout matrix now tests the active favorites list independently of the hidden arc, the approved portrait map-first geometry, and app pinning via the actual drawer options menu. It passes all seven viewports, Drive entry, favorites reorder/reload, and a mocked Android app launch.

## Android acceptance checks

| Check | Pass condition | Current status |
| --- | --- | --- |
| In-place upgrade from signed 1.1.6 | Same Android package and signer, original profiles and test trip still readable; no uninstall before the upgrade | Pending verified Android run |
| Default Home, Back and app return | Android offers AutoHome only after a user action; Home opens AutoHome from another app; Back dismisses the top UI first; Android can switch back to another Home | Mock and configuration tests pass; real Android pending |
| Lock, idle and permissions | UI lock can be released without Android administrator permission; no idle standby with stale GPS, navigation or trip recording; rejecting optional permissions does not block AutoHome | Core scenarios pass in Chromium; physical Android pending |
| Active session across views | On a stationary simulated route, rotate and switch between AutoHome, Drive Mode and full map; route, trip and media stay in sync without duplicate sessions | Pending Android and hardware tests |
| Launcher grid, media and OBD | Launch/remove a disposable test app; exercise a real media session and available OBD adapter; no false connected states when removed | Drawer bridge test only; physical hardware pending |

Still open: in-place Android upgrade and real-device HOME, Back, orientation and data retention; live map, OBD, media and trip continuity; OEM startup/lock combinations, exact performance measurements, and complete day/light/AMOLED and device-size review. The full AutoHome brief also includes additional editor, onboarding, power options, system diagnosis, content/Vehicle Studio and broader personalization work; it is not all implemented by this checkpoint. Phase 05 remains queued until Phase 04 review. No AppCore publication or notification.
