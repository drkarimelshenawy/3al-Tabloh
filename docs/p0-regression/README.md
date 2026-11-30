# Fullscreen and layout regression

Baseline `f2e8159`, parent `4e27bf8`. The previous native patch mixed legacy layout flags and `setDecorFitsSystemWindows`, while the cockpit read only WebView `env()` insets. Capacitor 8.6.2 publishes CSS inset variables from current system bars and the display cutout. The cockpit now uses that channel with an `env()` fallback, requests an inset dispatch to the WebView, and applies the modern edge-to-edge path in both bar states. The legacy path keeps its own flags. The physical source of the reported black area still requires handset verification. Removed fixed landscape padding and margins that independently reserved vertical space.

- `drive.jpg` and `autohome.jpg` show before and after from Chromium at desktop and phone dimensions.
- Drive dial grew from 492 to 513 CSS pixels at 1536 × 710 and from 531 to 576 at 1536 × 864. The source control has its own grid cell in landscape.
- 92 Chromium captures passed, covering 19 sizes, Arabic and English, rotation and enlarged text. The portrait strip showed three whole tiles and scrolled to the last tile in both directions. Simulated Capacitor inset changes moved the header from y=29 to y=6. 70 focused source tests passed.
- Android SDK and a connected device were unavailable. APK compilation, physical fullscreen, cutouts, transient system gestures, and bar restoration after rotation and exit remain pending on Android. Chromium evidence does not close this acceptance criterion.
