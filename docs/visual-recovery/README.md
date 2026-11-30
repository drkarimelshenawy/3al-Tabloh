# Drive and AutoHome visual recovery

Starting branch head was d03a0e6cef41ba6cafac14c826f8d69050c61cd0. The Android images supplied by the project owner are the pre-change device evidence. The updated panels in the two comparison sheets are screenshots from Chromium running the actual cockpit entry with mode=drive or mode=autohome. The reference panels are the supplied concept art.

- [Drive comparison](drive-comparison.jpg)
- [AutoHome comparison](autohome-comparison.jpg)
- [Rendered geometry by viewport](measurements.json)

## Layout changes

The previous dial used viewport units, could exceed its grid cell and included an oversized hero tile. The previous launcher rail used absolute placement with six independently sized controls. Fallback viewport rules also suppressed the launcher's vehicle tile. The active surface now allocates the system insets, status row, content and action strip first. The dial fits both dimensions of its remaining cell. The launcher has adjacent rail and stage columns in landscape and a six-action row beneath the stage in portrait. Controls retain the original handlers. Alpine Dusk is an original generated scenic asset compressed to a single 56,522-byte WebP shared by both surfaces.

## Verification

The previous visual runner reported clipping in 12 of 28 baseline cases. The final runner captured 44 rendered states with zero reported errors. The seven requested sizes were tested in both languages and modes. Two phone sizes were then rotated and restored without a reload, using explicit safe insets and device pixel ratios of 2 and 2.75. Measurements cover the visible dial, system bar, panel bounds, launcher rail, dock, and unobstructed centers of the navigation, media and rail controls. The navigation panel was opened on each of the 28 sessions. Both the reference and the updated landscape surfaces were inspected at 1536 by 864. No numerical image similarity was calculated.

The focused source suites passed 61 tests. The separate DOM suite passed 68 assertions. The Termux shell script passed bash syntax validation. Chromium performance counters sampled at idle for three seconds per mode recorded zero layouts and style recalculations in that sample. The sample did not measure Android GPU performance, active sensor updates, media playback or system HOME events.

Reproduce using a local HTTP server at the repository root, then run `QA_URL=http://127.0.0.1:8765 node scripts/automotive-visual-qa.cjs` with Playwright and a compatible Chromium installed. CHROMIUM_PATH and QA_OUTPUT are supported. The QA Android build entry is `bash scripts/drive-termux-qa.sh` on the development branch.

## Remaining differences

The bezel and button relief are lighter than the concept rendering. The navigation tile uses decorative perspective lines and launches the existing navigation flow. Data labels and available controls reflect the runtime. The empty favorite list shows the add action and populated lists use locally saved applications. Device captures for this revision and an Android build are outstanding.
