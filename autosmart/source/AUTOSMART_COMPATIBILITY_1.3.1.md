# AutoSmart 1.3.1 compatibility baseline

- Android Gradle Plugin 8.11.1, Gradle 8.13, Kotlin 2.1.21, JDK 17.
- Compile/target SDK 36, min SDK 21. Standalone application ID: com.altabloh.autosmart.
- Package visibility uses scoped queries for launchable apps, shortcut providers, icon packs, wallpaper services and launcher integrations.
- Internal widget-reset receiver is not exported; restart PendingIntent is immutable; no exact alarm permission is requested.
- Android 10+ backups use private app storage or the system document picker; older devices retain legacy backup paths. Export a backup with the document picker before uninstalling.
- On modern Android, direct wallpaper pixel access is restricted: wallpaper colors use the public system API and the legacy raw-wallpaper blur and wallpaper-image export are disabled. Setting and restoring user-selected wallpaper remain available.
- Legacy internal adaptive-icon APIs are avoided on Android 9+; custom mask override is unavailable there until replaced with a public rendering implementation.
- Rotation is enabled by default; launcher and settings handle system-bar / display-cutout insets. Legacy back navigation is opted out of predictive-back until migrated.
- Four existing legacy dependencies still use a scoped archive Maven repository. They are not claimed to be upgraded.
- Debug APK is for compatibility testing, not production release. Play Protect decisions and installation are not verified by APK signature verification alone.

## Device acceptance matrix (not yet executed)

Test Android 5.0/7.1 on ARM32, Android 8/10, Android 12/14 and Android 16 on ARM64; x86 and x86_64 if available.
Test 800x480, 1024x600, 1280x720, 1920x1080 and portrait/landscape including 1–2 GB RAM.

For each: clean install, HOME selection and return, launch apps, app drawer, rotate, long-press and move icons, app shortcuts, add/resize widgets, settings persistence, backup/restore, wallpaper picker, permissions denied, process restart. Record crashes and memory use. Verify no issue with installing the main 3al-Tabloh app alongside AutoSmart.
