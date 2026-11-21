# «ع التابلوه» — OBD connection compatibility / 2026-11-21

## Scope and status
U09 is **IN_PROGRESS**, not accepted. New browser-only preview at \`/obd/\` with explicit permission prompts, read-only command allowlist, serial transport (Chrome-compatible RFCOMM/USB serial as supported by OS), and four common BLE GATT layouts. No direct Wi-Fi TCP or universal USB OTG native bridge is included. No hardware test, no promise of all cloned ELM327 or proprietary professional diagnostic devices.

## Safe command set
ELM adapter setup: ATZ, ATE0, ATL0, ATS0, ATH0, ATSP0, ATI.
OBD reads: 0100, 0104, 0105, 010C, 010D, 010F, 03 (stored DTC), 07 (pending DTC), 0A (permanent DTC).
**Forbidden:** mode 04 (clear codes), control commands, ECU flashing, security access, arbitrary AT or CAN bus traffic. No VIN or location collection. No automatic scanning, upload, writes to app IndexedDB, or remote telemetry.

## Transport matrix
| Transport | Preview | Verification still required |
|---|---|---|
| Web Serial RFCOMM Bluetooth Classic | Implemented, where compatible | Android Chrome version, pairing, permissions, different ELM clones |
| Web Serial USB | API pathway; OS/device dependent | USB OTG / driver / WebSerial support |
| Web Bluetooth BLE | Four known GATT profiles | Actual characteristic mappings and notification fragments |
| Wi-Fi TCP | Not supported inside this PWA | Android TCP native adapter, controlled LAN access |
| Android Bluetooth Classic/BLE/USB | Native layer not implemented | Capacitor/Android permission model and plugin integration |
| Proprietary diagnostic tools | Not supported | Vendor protocol, SDK, terms and supported vehicle ECU |

## Acceptance gates
- Node tests on synthetic ELM frames and forbidden commands, build and GitHub Actions green.
- Physical Android Chrome tests of permission prompt, connect/disconnect, timeout, read stored and pending/permanent DTC, RPM, speed, load and temperatures.
- Check parked vehicle with ignition state and user permission. Never use while driving.
- Validate ISO-TP multi-frame and multiple ECU response handling per adapter before claiming comprehensive DTC parity. An incomplete response must not be displayed as fault-free.
- Native Android support for Wi-Fi TCP and wider USB/Classic must be built/tested separately.
- No production or main merge without acceptance.

References: Chrome Web Serial https://developer.chrome.com/docs/capabilities/serial , Chrome RFCOMM https://developer.chrome.com/blog/serial-over-bluetooth , Web Bluetooth https://developer.chrome.com/articles/bluetooth , Android permissions https://developer.android.com/develop/connectivity/bluetooth/bt-permissions , USB Host https://developer.android.com/develop/connectivity/usb/host .


## Protocol-aware DTC decoding hardening
- Adapter protocol is probed using OBD `0100` and `ATDPN` after the first explicit read request. CAN (6–9) replies include a DTC-count byte; older (1–5) replies do not. Unrecognized protocol numbers fail closed.
- ELM length-prefixed `0:/1:/...` frames are joined only with declared length and valid frame order; incomplete, ambiguous multi-ECU, or malformed replies do **not** become a false 'no faults'.
- This is still a browser implementation tested with simulated replies; native transports and hardware validation remain open.

## Native adapter stability patch (U09 H)
- Explicit USB serial speeds: 9600, 19200, 38400 (default), 57600, 115200, 230400, validated at the native Java boundary.
- Android Bluetooth Classic cancels active discovery before RFCOMM connection and aborts an outstanding connect via close() after twelve seconds; user may request cancel from the read-only UI.
- A dedicated policy-only Java smoke test now runs before Android debug compile. No physical compatibility certification or manufacturer ECU support is inferred.

## Wi-Fi adapter hotspot without Internet
The Android native TCP channel uses the selected Wi-Fi network socket factory, not the mobile-default route when Android has switched cellular data back on. It refuses the connection if no Wi-Fi network is active. Physical Wi-Fi adapter verification remains required.


## Debug package isolation
The generated test APK uses a separate Android package `eg.altabloh.obdpreview` to avoid overwriting any future official application. Ephemeral CI debug signatures may differ between builds; debug upgrade paths are not certified. Do not remove production apps or data to test OBD.


## Mode 01 extended safe PID and readiness capability
The exact same allowlist is enforced by Java and JavaScript: 0100, 0120, 0140 capabilities, 0101 MIL/readiness indicator, RPM, speed, coolant and intake temperatures, manifold pressure, throttle, fuel trims, air-flow, ignition advance, fuel tank level, and ECU module voltage. Values use standard SAE Mode 01 conversion formulas; unsupported PIDs must be checked against ECU bitmasks and reported as unavailable, not invented. There are still no writes, no VIN requests, and no unsupported manufacturer commands.


## Device-free end-to-end preview (virtual ELM)
A deterministic local ELM emulator now exercises the **same** UI command pipeline and decoders, using five synthetic scenarios (healthy CAN, DTC-fault CAN, old ISO, unavailable sensor, malformed DTC). Its banner always states **SIMULATED — NOT A REAL VEHICLE SCAN** and it performs zero Bluetooth, serial, Wi-Fi, USB, storage, location or server requests. Safe PID bitmasks are queried before reading standard engine values, and a separate Mode 01 PID 01 control checks MIL and reported DTC count. This reduces device-lab prerequisites, but does not validate any physical adapter.


## Additional transport compatibility
- Android 8–11 BLE discovery now explicitly requests legacy scanning permission, only at the user's action, with location data never queried or saved. Android 12+ Nearby Devices stays unchanged. Android companion pairing could reduce permissions but is not yet implemented.
- USB multi-port selection is user-selectable, based on the installed driver's reported ports. Unknown HID and proprietary USB adapters still require vendor SDKs/drivers; the existence of OTG does not make every USB adapter compatible.


## Browser Web Serial baud rates
User selects an explicit 9600 / 19200 / 38400 / 57600 / 115200 / 230400 baud from the connection panel; the value is validated before opening Web Serial. The availability of USB Serial or Bluetooth RFCOMM picker depends on browser/OS capabilities. No automatic port scanning is performed.


## Explicit insecure Classic Bluetooth compatibility fallback
Some inexpensive SPP devices only accept a lower-security RFCOMM connection. This is **not automatic**: the user must explicitly tick a compatibility checkbox (off by default); the app uses Android `createInsecureRfcommSocketToServiceRecord` only for Bluetooth Classic. Warn about weaker pairing/eavesdropping security and never expand the ECU command allowlist. This fallback requires physical adapter testing and should not be broadly recommended.


## Native feature gate
The Capacitor UI only displays Android-native connection options if `isNativePlatform()` and `isPluginAvailable('ObdNative')` both confirm the real plugin; an Android shell without registration remains in browser-only mode and does not show nonfunctional USB/Wi-Fi buttons. Java/JS command allowlists now have an automated exact parity test.
