# Android OBD native integration — Development only

This source is an **Android Capacitor plugin candidate**, not a shipped APK. The PWA remains the main product. The separate Android packaging step must be completed before the native bridge exists at runtime.

## What works in this code path
- Classic Bluetooth SPP for user-paired adapters, BLE scan/GATT (four specified profiles), local-only IPv4 TCP for Wi-Fi adapters, and USB OTG serial through a USB driver library (CDC ACM / CH34x / CP210x / FTDI / PL2303 where supported by that library).
- \`ObdReadPolicy\` enforces a narrow set of adapter setup commands and read-only Mode 01/03/07/0A commands **at the Android boundary**, independently of browser-side checks.
- One foreground session, explicit user action, bounded response, bounded timeouts and explicit disconnect. A connection to an adapter is **not** proof that the ECU is readable.

## Generate the Android project (only on an authorized development machine)
1. Build the existing public web assets with \`npm run build:pages\`. This creates \`dist/\`.
2. Install matching stable versions of \`@capacitor/core\`, \`@capacitor/cli\` and \`@capacitor/android\`; create an Android Capacitor app for app ID \`eg.altabloh.app\` (the supplied \`capacitor.config.json\` uses \`dist\`).
3. Run \`npx cap add android\` to generate a new native project (not committed on this branch). Verify **minSdk >= 26** and compile SDK 35 or newer; review Android 17 local network permission if targeting SDK 37+.
4. Copy both Java files from \`native-android/obd\` into \`android/app/src/main/java/eg/altabloh/obd/\`.
5. Register \`ObdNativePlugin.class\` in the generated \`MainActivity\` before \`super.onCreate\` using \`registerPlugin(ObdNativePlugin.class)\`. See Capacitor's custom native code docs; do not register it on untrusted remote origins.
6. In \`android/app/src/main/AndroidManifest.xml\` declare \`INTERNET\`; \`BLUETOOTH\` (maxSdk 30); \`BLUETOOTH_ADMIN\` (maxSdk 30); \`BLUETOOTH_CONNECT\`; \`BLUETOOTH_SCAN\` with \`neverForLocation\` only if scan results won't be used for location; \`<uses-feature android:name="android.hardware.usb.host" android:required="false"/>\`. On Android 17 targetSdk >= 37 declare and request \`ACCESS_LOCAL_NETWORK\` as appropriate.
7. Add \`maven { url 'https://jitpack.io' }\` to Android dependency repositories and \`implementation 'com.github.mik3y:usb-serial-for-android:3.12.0'\` to app Gradle dependencies. Confirm the artifact and review its license/versions.
8. \`npx cap sync android\`; build a **debug-only** APK in Android Studio / Gradle on a test device. Signing/release and existing-data migration have not been verified.

### Required manual acceptance matrix
| Transport | Precondition | Test |
|---|---|---|
| Bluetooth Classic | Paired adapter with ELM327-style SPP | Android 12+ nearby permission, cancel, connect, timeout, reconnect |
| BLE | Supported GATT profile 18F0, FFF0, FFE0 or Nordic UART | Scan, notify subscription, disconnect, permission denial |
| Wi-Fi TCP | User manually joins adapter hotspot, types private IPv4 and port | Fail on public IP, wrong port, network loss, timeouts |
| USB OTG | User permits USB device; serial driver supports chipset | Driver discovery, denial, unplug, 38400 baud and re-connect |
| ECU | Parked vehicle, appropriate ignition and engine state | Mode 01 values, 03/07/0A codes versus known-good scanner |

## Gaps / safety
- No vendor-proprietary ABS/SRS/TCU/U DS, no VIN collection, no DTC clearing, no ECU writes, no background tracking, and no access from arbitrary remote webpages.
- USB driver/library correctness, Android compilation and device/vehicle interoperability have **not yet been tested**. Bluetooth profiles vary among manufacturers and clones.
- The current bridge uses low-bandwidth sequential requests. Complex multi-ECU responses must fail closed in the existing JS decoder.
- Permissions can vary by Android API and app target. On Android 11 and below, scanning may require location permission; this implementation deliberately limits **BLE discovery** to Android 12+ rather than silently requesting location.
- The native code is source integration scaffolding. Do not claim all Android devices/vehicles work based on Node unit tests.

References:
- https://capacitorjs.com/docs/v6/android/custom-code
- https://developer.android.com/develop/connectivity/bluetooth/bt-permissions
- https://developer.android.com/reference/android/hardware/usb/UsbManager
- https://developer.android.com/privacy-and-security/local-network-permission
- https://github.com/mik3y/usb-serial-for-android

## Native build integration helper
Capacitor 8.6.2 is pinned in package.json. After `npm install`, `npm run build:pages`, and `npx cap add android`, run `npm run prepare:android-obd` to register this plugin and then `npx cap sync android`. The draft debug CI uses these commands in a disposable workspace. Neither CI success nor an APK artifact means hardware compatibility has been proven.

## Wi-Fi adapters without Internet
Android may select cellular data when an OBD hotspot has no Internet. The connector now creates its TCP socket specifically on an active Wi-Fi Network using Network.getSocketFactory(), rather than process-wide binding or a default cellular socket. ACCESS_NETWORK_STATE is declared. Users join the adapter network themselves and provide its private IPv4 address/port.

Android 17 local-network permission is only required once targetSdk is upgraded to 37; current Android debug build does not claim targetSdk 37 compatibility.

## Test APK identity and signing isolation
The Android debug shell intentionally has appId `eg.altabloh.obdpreview` and is labelled **ع التابلوه OBD Preview**. It is a separate test app, not the production app ID. GitHub Actions uses an ephemeral Gradle debug keystore; installing different CI builds may require removing an earlier **preview** build first. Never uninstall a production application or assume the preview shares its local IndexedDB data. Real release signing and upgrade tests remain unimplemented.

## Android 8–11 BLE and USB multi-port support
On Android 8–11, BLE discovery now uses an explicit opt-in `ACCESS_FINE_LOCATION` permission limited by manifest to maxSdkVersion 30. No GPS, geolocation API or storage of location is performed. Android 12+ continues to use nearby Bluetooth permissions. Users can decline, in which case BLE scanning is unavailable; Android's CompanionDeviceManager offers a future location-permission-free alternative. USB drivers now surface the number of serial interfaces and let users select a port explicitly (useful for multi-port FTDI dongles), with native bounds checking.
