# MoCar phase 3 — experimental on-demand ELM327 Wi-Fi TCP for Android

Date 2026-11-22; branch feat/v4-mocar-obd-wifi-native-20261122
Base: c95353becae76463d4f027cee909bb7b9d23b503

## Native implementation
- A new local Capacitor Android plugin TablohObdWifiPlugin copied into generated Android source via scripts/inject-obd-wifi-native.cjs after cap sync, registered in MainActivity before super.onCreate.
- Strict **RFC1918 private numeric IPv4** and port validation, no DNS or public endpoint. Select Wi-Fi network (or Ethernet fallback) explicitly to reach adapters even when Wi-Fi has no internet. Only an explicit user action initiates a connection.
- Short connect/read timeouts, bounded reply size, automatic teardown on app pause/destroy, no background scans, no stored addresses, no telemetry and no source-kit MoCar server code.
- Adapter initialization: ATI, ATE0, ATL0, ATH0, ATSP0 (ELM adapter configuration, not ECU writes). ECU commands restricted to 0105, 010C, 010D, 010F, 0111, 012F, 0142 (Mode 01 read-only PIDs).
- One manually requested set of measurements, then no automatic reads. Unsupported PIDs show unavailable; no synthetic speed. No DTC read/clear or actuator control.
- Existing parser diagnostics/obd-pid-core.js handles supplied replies. Java returns raw adapter replies to local JS only; no remote calls.
- Android requires INTERNET plus ACCESS_NETWORK_STATE (normal permissions); no Bluetooth/location permission. Guard rejects SDK-target 37+ pending proper ACCESS_LOCAL_NETWORK runtime permission integration as described in Android's current documentation.

## Limits
Actual physical ELM327 compatibility and accurate readings are **not yet proven**. The adapter may use a different socket port, require setup, reject ELM init commands, be counterfeit, or lack the requested PID. Wi-Fi does not establish CarPlay, Android Auto, Launcher, BLE/Classic BT or USB support. APK compilation and emulator testing cannot certify an adapter session.

## Testing and release gate
npm run verify:bundle, npm run check, npm test, npm run build:pages; Android native injected-source contract, WebView asset tests, Gradle assembleDebug and lintDebug in CI.
IndexedDB v6, user records, backups and app version remain unchanged. Release stays in draft, no main merge or publication. No use while driving.
