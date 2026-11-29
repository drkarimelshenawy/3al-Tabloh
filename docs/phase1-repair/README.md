# Phase 1 visual repair

The media title and vehicle model use two-line limits. Navigation tools reserve independent columns for icons and the destination label. Favorites retain independent scrolling and bounded labels. The vehicle description now has its own minimum-width track. A source button occupies a separate corner from media text.

The native cockpit now requests layout behind hidden system bars, configures short-edge cutout support, and requests fresh insets and layout. Exiting restores captured system UI visibility and cutout mode. On Android 30+ the standard app returns to decor-fitted layout. The existing user preference continues to control whether Android bars are visible.

## Evidence

- `drive-review.jpg` and `autohome-review.jpg` show implemented landscape and portrait layouts plus long text fixtures.
- The inset screenshots are Chromium simulations, with top safe area 26 and 0 pixels. The header moves from y=28 to y=6. They do not prove Android window behavior.
- `geometry.json` records 92 screenshots at 19 viewport sizes, both languages, rotation and return, with 125% and 150% text cases. Zero geometry errors in the final run. Intentionally clamped labels are checked against card boundaries rather than their full underlying scroll height.
- 70 focused source tests passed. JavaScript syntax and Termux shell syntax passed.

## Remaining device verification

Android SDK, Java compiler and an attached Android device were unavailable in this environment. Native compilation and the absence of the black top strip on Android remain unverified. Build the QA variant with `EXPECTED_COMMIT=<reviewed-commit> bash scripts/drive-termux-qa.sh`. Toggle bars in both modes, rotate and return, then exit to the main app. Check the display cutout, transient system gestures, navigation bar and restored status icons. The default return to decor-fitted layout also needs this check on the handset.

The media and vehicle text fixtures are QA content. Live GPS, OBD and external MediaSession hardware were not exercised during this repair. The existing cinematic road, bezel artwork and supported controllers continue to supply the interface. Metallic reflections and the illustrated reference car still differ from the supplied concept artwork.
