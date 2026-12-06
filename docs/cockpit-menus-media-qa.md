# Cockpit menus and music: review checklist

Baseline `2989bbcf34c4aab40723549b687f6b39578b6dd9`. This is a source-only staging change; no production APK or AppCore distribution.

- Drive Mode and AutoHome share menu bounds, adaptive option grids and keyboard focus behavior. The top-level content panels keep an in-view close button; modal dialogs keep a close action reachable while scrolling. The full-screen map stays edge to edge and retains its own controls.
- The media widget keeps a paused local file selected until a source change, resumes progress updates after a seek, and recognizes the Previous action that restarts a track. Media capabilities and the parked-only app-launch rule remain enforced.
- The browser audio fixture uses a generated, silent WAV and verifies selection, actual play/pause, seek, and repeat. Android integration tests simulate provider sessions rather than claiming coverage on a vehicle or HONOR device.
- Browser geometry and interaction tests exercise portrait phones, portrait tablet, short and wide landscape, Arabic/RTL and English/LTR. Hardware insets and external-player integrations still require tests on physical devices.

```sh
node --test tests/smart-media-v2.test.cjs tests/cockpit-local-media.test.cjs tests/integration-live.test.cjs
node tests/cockpit-menu-matrix-browser.cjs
node tests/cockpit-media-browser.cjs
node tests/drive-stage-browser.cjs
node tests/drive-auto-navigation-matrix-browser.cjs
node tests/autohome-matrix-browser.cjs
```
