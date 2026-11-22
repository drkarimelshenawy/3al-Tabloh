# v4 — tools discoverability and mobile UX recovery (2026-11-22)

## Root cause observed
The original cockpit and four-way OBD page existed under /cockpit/ and was linked only within a nested vehicle profile. No visible entry from main navigation, dashboard, Cars list or Maintenance. Previous PRs were draft and not merged to main. Hence users could reasonably see no new features even when testing a correctly built APK. The previous Android version was 0.9.10.1 across multiple feature branches.

## Implemented in this feature branch
- Dedicated #/tools page: Cockpit & four read-only OBD transports, reference fault code library, Egypt car directory, manual trips, roadside guidance.
- First-class entry from side drawer, Home dashboard, Cars list, and compact Maintenance shortcuts. Preserve five core bottom tabs.
- Replace three oversized stacked reference links with compact actions; reduce maintenance card visual density by collapsing editable schedule details under a normal HTML details disclosure while leaving switch and provenance visible.
- In optional vehicle form, keep required make/model/year/odometer visible and place technical / ownership fields in explicit expandable groups. No form fields removed, renamed or migrated; editing expands details by default.
- Restore safe scrolling and top/bottom insets for the vehicle modal and shrink the overlaid floating action button.
- Bump app version to 0.9.10.2 and cache key for unambiguous APK identification. Never auto-uninstall or overwrite a data-bearing app.
- Mobile Chromium smoke will verify routes and discoverability; Web data safety, Android Gradle build and Lint must pass.

## Important scope and limits
Not all 170 source MoCar items were ported. The implemented set currently comprises a redesigned cockpit, six reference theme thumbnails, and four ELM327 read-only connection transports alongside existing app features. Actual Bluetooth Classic, BLE, Wi-Fi and USB adapters still require hardware tests. This PR must remain draft and off main until accepted. No application storage schema, cloud endpoints, APK signature credentials or personal car data modified.
