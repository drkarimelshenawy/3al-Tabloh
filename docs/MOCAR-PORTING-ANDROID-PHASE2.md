# MoCar 40.43 — phase 2 sourced theme previews and read-only OBD telemetry parser
2026-11-22 | Branch: feat/v4-mocar-source-themes-obd-core-20261122

## Original archive inspected
Source: user-uploaded MoCar_V40.43_Transfer_Kit_COMPLETE.zip (878 ZIP entries, 9.1MiB).
Explicitly inspected README_AR.md, 03_Port_to_3al_Tabloh/MIGRATION_GUIDE_AR.md,
04_Index_And_Audit/SECURITY_AND_RIGHTS_NOTES_AR.md, and six
01_WEB_Ready/public/assets/mocar-reference/theme-packs/<name>/theme.json files.
Each theme ID and color/car_width/background descriptor is taken from those
user-provided theme files; the authored JS code is new. The preview image is an
optimized *mosaic from the six source preview.png files* in order:
main, drive, circle, garage, modes, tesla, with each tile 96×54 raster pixels (shown at responsive CSS size).
This is a *reference gallery*, not six complete faithful launcher UIs.

### Actual behavior
- Six selectable original MoCar preview styles in the in-app cockpit.
- Settings remain an isolated localStorage key. No IndexedDB schema or vehicle data writes.
- Theme choice only styles the new original cockpit and never shows fake live speed.
- OBD Mode 01 read-only PID converter is a pure isolated JS component:
coolant (05), RPM (0C), speed (0D), intake temp (0F), throttle (11),
fuel level (2F), ECU voltage (42). Strict allowlist for commands; no
DTC clear, actuator tests, writes or firmware changes. Missing responses are null.
- **OBD hardware connectivity remains disabled.** This parser alone is not a
Capacitor plugin, Bluetooth driver or proof of physical adapter compatibility.

### Security/privacy/release
No DEX, credentials, APK signatures, MoCar server/API contacts, hidden trackers,
old AndroidManifest, fonts or full image/logo bundles are transferred.
The screenshot thumbnails are solely preview assets on a protected feature branch;
verify branding/imagery rights before public deployment. No main merge,
production push, new runtime permission or data migration is authorized.

### Test gates
npm run verify:bundle; npm run check; npm test; npm run build:pages;
npm run build:android:web; GitHub Android assembleDebug/Lint and real-device QA.
Physical Bluetooth Classic, BLE, USB, Wi-Fi OBD and Android Auto remain separate work.
