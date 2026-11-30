# Drive Mode and AutoHome visual review

[Drive comparison](drive.jpg) · [AutoHome comparison](autohome.jpg) · [Per-capture geometry](measurements.json)

The sheets pair the supplied artwork with the implemented cockpit at 1536×864. The second row compares the supplied Android landscape capture to the new Arabic Chromium render after rotation. Their viewport, system bars and live data differ. The last row includes portrait captures and a 50% composited landscape overlay. The overlay serves as a registration aid.

At 1536×864 the implemented Drive dial is 525 CSS pixels in diameter, centered horizontally at 768. The reference ring measures approximately 540 pixels. The dial clears the status bar by 29 pixels. The dock starts at y=673. Glass and metal highlights, the lower sill, and the perspective street grid use static artwork. The runtime supplies the readings. Navigation displays a neutral map graphic until the user selects a destination. AutoHome reserves the center for the road and car. Its tray reflects the available favorites, with horizontal scrolling for longer lists. The reference depicts a different road scene, richer reflected lighting, more media controls and six populated favorites.

## Validation

Chromium produced 60 screenshots, including 16 captures after rotation and return with asymmetric simulated system insets. Both modes ran in Arabic and English at 360×800, 393×873, 800×480, 1024×600, 1280×720, 1536×864 and 1920×720. Additional runs at 740×320, 915×412, 600×760 and 1180×532 used 125% text and isolated QA favorite fixtures. Device scale factors were 1, 2 and 2.75. Each scenario exercised the navigation control. The geometry assertions reported zero errors, including checked control hit targets and text overflows. The targeted source and interaction suites passed 61 tests and 68 checks respectively.

In a three-second 1536×864 idle sample in headless Chromium, CDP recorded zero layouts and zero style recalculations for both surfaces. Android GPU cost, physical status-bar contrast after rotation, launcher lifecycle, media, GPS and OBD hardware still require device verification. This review did not build or install an APK.

From the checked-out feature branch on Termux, run `EXPECTED_COMMIT=<reviewed-sha> bash scripts/drive-termux-qa.sh` to build the QA APK. On the handset enter Drive Mode after confirmation, rotate twice, check the status icons, then exit to verify restoration. Repeat from Android HOME and open the drawer and favorites in each orientation.
