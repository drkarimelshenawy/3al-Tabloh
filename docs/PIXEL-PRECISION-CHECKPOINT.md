# Pixel precision checkpoint — 29 November 2026

Baseline inspected: 171c7cad3380786f58491838cab7f243591df701 (28 commits newer than the previous Sovereign delivery).
Same branch and draft PR #52. No production/native identity, signing, database schema or HOME lifecycle changes.

## Reference decomposition
Drive reference: shallow curved status band (~9% height), navigation left (~30% width), central instrument (~36% width / ~60% height), media upper right, vehicle lower right, slim trip entry lower left, metallic lower dock (~76% width).
AutoHome reference: head-unit perimeter, left side rail (~9% width), cinematic center, clock glass on left, navigation/media right, favorite tray below.
Palette: deep blue-black, instrument cyan #63D3FF, champagne #D9AC64, restrained neutral highlights.
Geometry is implemented with flexible viewport-based grid areas; narrow phones reflow to cluster plus two-column tools (Drive), clock plus side rail/tools (AutoHome).

## Source implementation
- precision-ui.js/css augment the existing Sovereign runtime, moving existing clock nodes and invoking existing action handlers.
- sovereign-road.svg is original, unbranded decorative vector artwork: sky, mountains, perspective road, rear vehicle. It is NOT a reference screenshot or a vehicle model photograph.
- Drive uses layered metallic rings, luminous scale, lower road/car vignette, glass navigation and media, unavailable telemetry dashes and a separate trip control.
- AutoHome uses a different stage with large glass clock and side rail; actual installed app favorites retain native icon loading.
- Custom playback/seek controls use the existing audio element. No simulated playback or route.
- Offline cache revision 63 includes all three new assets.
- Existing scripts/drive-termux-qa.sh remains the single QA APK build entry point. Application IDs remain com.altabloh.app and com.altabloh.app.qa.

## Verification actually executed
68 DOM interaction assertions passed, zero failed, across Drive/AutoHome and Arabic/English.
Verified unique clock, decorative dial scene, unavailable speed and telemetry, disabled seek without source, six AutoHome side actions, modal navigation and Escape close.
JavaScript syntax and existing Termux script Bash syntax passed.
No new hardware or APK result is claimed.

## Visual comparison blocker — NOT PASSED
Official Debian Chromium was downloaded and extracted. Launch failed before creating a page: process_singleton_posix.cc socket() failed: Operation not permitted; crashpad ptrace also denied. No screenshot was created.
Thus reference overlays, rendered alignment/clipping, color/contrast and viewport acceptance were NOT measured. No pixel-similarity number is claimed.
The Playwright matrix now includes 1536x864 plus all six requested sizes in both modes/languages (28 cases), and selects the actual visible AutoHome rail instead of its hidden Drive dock.
Serve repository root and run scripts/automotive-visual-qa.cjs in a browser-capable QA environment with Playwright installed; optional CHROMIUM_PATH, QA_URL and QA_OUTPUT are supported.
DOM runner: JSDOM_PATH=/absolute/path/to/jsdom node scripts/precision-dom-qa.cjs.

## Remaining differences from reference
- Road/car imagery is stylized vector artwork, not the concept's photorealistic cinematic rendering.
- No fake live navigation route, connection icons, fuel/battery levels or vehicle health badges.
- No fabricated media equalizer or previous/next playlist buttons without a playlist.
- Metal/glass treatments and exact geometry remain unverified visually.
The implementation is reviewable source work, not a claim of completed pixel fidelity. PR remains draft.
