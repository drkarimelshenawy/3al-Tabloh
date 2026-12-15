# Phase 2 acceptance record

Review candidate for feat/altabloh-promax, based on 365e1ca1babd6cc6b1de863e7c0d7a941835e041 with the fixes in this change. Offline revision 348. Scope stops before OBD PRO. No publication, merge, Android identity or signing changes.

| Package | Exit check | Evidence and status |
| --- | --- | --- |
| Identity | Featured and archived designs remain selectable. Original layouts have seven distinct slots in both orientations. Only the preview shows sample speed by default. | Pass in browser and geometry checks. Four original themes across two surfaces, orientations and light/dark-blue modes. Separate Studio suite covered 288 combinations across six earlier themes, four display modes, six sizes and two languages. |
| Driving | Map, trip, media and sensor panels remain available. Guidance takes priority. Expired speed clears. First launch and storage failure are distinguishable. | Browser pass with synthetic input. Smart portrait map and shortcuts no longer share a column. The prayer location prompt fits the short slot. Garage initialization is left to the main app. Blocked reads still report failure and recover on a vehicle event. |
| Customization | Studio profile opens in the correct surface. Compare, cancel, commit, reload, fullscreen and motion lock work. Conflicting writes and simulated quota failure preserve prior settings. | Live design suite passed for both surfaces. The advanced gallery test explicitly opens the archive before selecting Signature. Production appearance suite passed 32 cases plus deferred gallery checks with a simulated native bridge. |
| Integration and performance | Reuse existing dials and services. All 32 runs finish 32 frame intervals before timeout. Repeated edits retain one preview and one instrument or clock. | Pass in Chromium. No net listener count growth over 40 switches per surface after warm-up. See [raw measurements](phase2-browser-results.json). |
| Validation | Targeted automated runs, rendering review and reproducible device checks | Web review complete for this matrix. Device and full-bundle validation remain open. |

## Measurements

Headless Chromium 131.0.6778.0 on Linux with Node 24.24.0. Local source subset retrieved from GitHub including Studio assets. Service workers blocked. Readiness measures page navigation to the instrument or grid selector. Median 529.5 ms over 32 cases, maximum 1041 ms. Highest per-case p95 frame interval 16.8 ms, longest interval 33.3 ms. These short samples describe this runner only.

The separate editor stress test samples after explicit garbage collection. Drive listeners stayed at 848 and DOM nodes at 4450. AutoHome listeners stayed at 888 and nodes moved from 5178 to 5174. JS heap grew by 103396 and 5940 bytes respectively. This does not bound long-session memory or native GPU use.

## Reproduction

Use a checkout with Playwright and a compatible Chromium. Set TABLOH_CHROMIUM_EXECUTABLE if needed. Use the built site for distribution checks. This review used TABLOH_TEST_SITE=. for the two Phase 2 browser runners.

```sh
node --test tests/navigation-guidance.test.cjs tests/phase07-design-core.test.cjs tests/promax-carmate-themes.test.cjs
node tests/signature-instruments.cjs
node tests/phase07-premium-browser.cjs
node tests/phase07-production-integration-browser.cjs
mkdir -p captures
export TABLOH_PHASE2_PERF=1 TABLOH_CAPTURES=captures
npm run qa:phase2:visual
node tests/live-design.cjs
```

The selected Node suites passed 54 tests with zero skips. The instrument harness separately passed eight layouts, 108 input states and preview/lifecycle checks. The broader repository suite and its native-only tests were not run here.

## Pending device sign-off

The runner had no Android SDK, adb, emulator, attached Android target or Termux. Only shell syntax and the three result labels were checked locally. On a configured Termux installation use a clean target-branch checkout with the existing QA script. It fast-forwards the checkout, generates the native bundle and requires native tests. It builds the separate QA package without installing it. A requested visual check that is blocked or fails now propagates to the summary and exit status.

```sh
TABLOH_QA_BRANCH=feat/altabloh-promax TABLOH_QA_VISUAL=1 bash scripts/drive-termux-qa.sh
```

Before device approval verify actual WebView rotation, offline restart, media, navigation, vehicle selection, hardware speed source and motion lock on the QA build. No real road, phone or adapter validation is implied. Revert this change and advance the cache revision for rollback. No migration is required.
