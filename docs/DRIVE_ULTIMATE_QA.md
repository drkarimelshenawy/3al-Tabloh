# Drive / AutoHome recovery checkpoint

Baseline: 17a5d36e8425f327af5c53d762ad17c98a0a433c.
Production identity remains com.altabloh.app. QA: com.altabloh.app.qa.

Implemented:
- Standard cockpit entry now offers explicit Start/Cancel before navigating to a standalone Drive document.
- HOME cold and warm intents navigate to mode=autohome; normal app entry remains separate.
- A shared standalone runtime gives both modes their own top bar, cluster/dock layout and modal tools without the standard app frame.
- Drive exit returns to the standard app; pagehide stops the existing GPS session.
- Explicit allow-listed plugin registration fallback for Drive and Geolocation.
- Corrected Java package-name validation that rejected valid installed apps.
- HOME support reflects whether Android supplies HOME settings; default status still comes from PackageManager.
- First-vehicle layout constrains intrinsic widths and uses natural-flow navigation instead of floating misplaced actions.
- Termux fetches the same branch fast-forward, supports EXPECTED_COMMIT, regenerates the tracked bundle and avoids nested repeated complete suites.

Verified here:
- Combined application JavaScript generated and syntax checked.
- Five modified/new runtime JavaScript/configuration files syntax checked.
- 12 existing GPS and HOME tests passed, zero failed.
- Native generator applied twice to an isolated manifest/activity fixture and --check passed after both runs.
These checks do not establish Android runtime success.

Run from a clean checkout:
bash scripts/drive-termux-qa.sh

Required physical-device acceptance:
1. Build/install QA beside production; never uninstall production.
2. Enter Drive, cancel and confirm, exit/back; verify production HOME remains unchanged.
3. Open HOME settings, select QA AutoHome, press HOME repeatedly, launch another app and press HOME again.
4. Restore original HOME from system settings.
5. Grant/deny GPS, start/stop, background/return; unavailable speed must remain a dash.
6. Connect actual ELM327 separately over each supported transport; no adapter tests were performed here.
7. Exercise first-vehicle steps with keyboard/photo and RTL/LTR at phone sizes.
8. Inspect 800x480, 1024x600, 1280x720 and 1920x720 layouts on runtime hardware.

Unverified/incomplete:
- No Android SDK/emulator/signing environment is available in this session; no APK was produced.
- No screenshot-based browser layout run was performed here.
- Full distinct behavior for every theme/layout, active vehicle status, favorites, all OBD error distinctions and Android back lifecycle still require implementation/review and device acceptance.
- QA web production-endpoint isolation is inherited from the baseline and is NOT proven complete; use offline QA until audited.
The PR remains draft; this checkpoint does not claim ULTIMATE acceptance.
