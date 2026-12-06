# Drive Mode and AutoHome navigation verification

Baseline: `e980f7711ec37e79c3f7f24ac22908bfe8ce31be`. No Android identity, signing, release, or new map provider changes.

- Route matching remains exact against the previous full scan, including on loops. The long-route test checks that at most one fifth of the segments need exact projection on the test fixture.
- Online route/search requests have bounded waits; a compatible installed road graph is used when online routing fails. Offline routing does not imply worldwide coverage, traffic, or offline base tiles everywhere.
- Transient GPS loss or app backgrounding keeps the route; new guidance requires a fresh position. Arrival rejects inaccurate fixes and fast drive-bys.
- Chromium: two layouts, six viewport sizes each (320×690, 390×844, 640×240, 800×480, 1160×570, 1440×720); Arabic/RTL and English/LTR; validates card geometry and simulated guidance. Expanded map and exit are exercised in Drive and short AutoHome.
- The AutoHome-specific matrix exercises touch geometry, favorites, launcher bridge mock, media source picker, and Drive entry. These are not tests on vehicle hardware or Android field GPS.

Example commands:
```sh
node --test tests/navigation-guidance.test.cjs tests/navigation-offline-core.test.cjs tests/drive-route-card.test.cjs tests/drive-turn-cue.test.cjs
TABLOH_MATRIX_CAPTURE=./qa node tests/drive-auto-navigation-matrix-browser.cjs
TABLOH_CHROMIUM_EXECUTABLE=/path/to/chromium node tests/autohome-matrix-browser.cjs
node tests/drive-stage-browser.cjs
```
