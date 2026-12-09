# Optional native Android map preview (1.0.9.8 development)
 
Drive Mode and AutoHome continue to use the same default navigation surface. Where the shared large map's settings are available, an Android build with the navigation plugin offers **Try native map view** after explicit confirmation. Web and unsupported builds do not expose it. It is not available during active guidance, offline use, or the driving lock.
 
The non-exported activity uses MapLibre Native Android with the same OpenFreeMap day/night styles tested by the isolated benchmark. It opens at the current viewport; it does not request location, send route geometry, run a second routing engine, or provide turn guidance. Back returns to the existing map without modifying its state. Failed map loads show a retry control. The experiment is online-only; it does not imply the Cairo–Suez offline package is integrated in the Android activity.
 
The branch QA compiles the product debug APK without publishing and keeps the separate four-case benchmark. Product UI lifecycle and physical-device FPS, GPS, memory and power still need measured verification before any default renderer cutover. No signed release or AppCore distribution is part of this checkpoint.
