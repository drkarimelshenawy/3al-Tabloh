# ع التابلوه — OBD compatibility, evidence and final lab acceptance matrix

**Status:** Development-only, read-only, not hardware-certified. Last desk audit: 2026-11-21.
**App:** \`eg.altabloh.obdpreview\` Android debug preview; web PWA \`/obd/\`.
**Data policy:** no ECU clearing, actuator commands, VIN polling, private locations, cloud uploads, or automatic background Bluetooth scans.

## Meaning of statuses
- **Automated tested:** Code path exercised by CI tests or compiled Android without hardware.
- **Platform-dependent:** Android/browser API present but behavior depends on OS, chipset and permissions.
- **Not tested on hardware:** No claim of connection to any real dongle, ECU, car, or sensor.
- **Not implemented:** No real diagnostic support; not a hidden feature.

## Connection matrix

| Transport / adapter | Implemented source | CI | Real compatibility | What users need later |
|---|---|---|---|---|
| Android Bluetooth Classic ELM327 SPP | Secure RFCOMM, cancel discovery, 12s deadline; *manual* lower-security fallback | Java compile/JS tests | Not tested on hardware | Paired OBD dongle; check secure mode first |
| Android BLE ELM-compatible | GATT profiles 18F0, FFF0, FFE0, Nordic UART; notify writes and scan | Java compile/JS tests | Not tested on hardware | Dongle with matching service/characteristics |
| Android BLE on 8–11 | Explicit legacy location permission for discovery (never read or stored) | Java compile/JS tests | Not tested on hardware | Allow permission or choose other transport |
| Android BLE on 12+ | BLUETOOTH_SCAN / BLUETOOTH_CONNECT prompt | Java compile/JS tests | Not tested on hardware | Accept Nearby Devices request |
| Android Wi-Fi TCP ELM | User-specified private IPv4 and port, Wi-Fi-bound socket even without Internet | Java compile/JS tests | Not tested on hardware | Join adapter hotspot; enter its documented IP/port |
| Android USB OTG | usb-serial-for-android, USB consent, baud/port selection | Java compile/JS tests | Not tested on hardware | USB Host-capable Android + driver-compatible dongle |
| Web Serial | Browser picker + explicit 9600–230400 baud | Node tests | Platform-dependent / not hardware-tested | Compatible browser/OS |
| Web Bluetooth | Browser user picker + four known GATT profiles | Node tests | Platform-dependent / not hardware-tested | Compatible BLE dongle/browser |
| Classic insecure compatibility | Explicit checkbox, OFF by default | Source/CI tested | Not hardware-tested | Only after secure pairing fails; weaker authentication |
| iOS native, proprietary Bluetooth Classic | None | — | Not supported | Separate iOS implementation/Apple device rules |
| J2534, DoIP, ELM incompatible HID, vendor SDK hardware | None | — | Not supported | Vendor SDK/protocol/contract and dedicated adapter |

The USB serial driver's upstream documentation lists **CDC ACM, FTDI, CP210x, CH34x and Prolific PL2303** families. The **driver** being capable does not certify every particular adapter model.
References: https://github.com/mik3y/usb-serial-for-android ; https://developer.android.com/develop/connectivity/bluetooth/bt-permissions ; https://developer.android.com/privacy-and-security/local-network-permission .

## Vehicle protocol matrix

| Standard | Intended coverage | Limits |
|---|---|---|
| ISO 15765-4 CAN (OBD-II) | Standard Mode 01, 03, 07, 0A via ELM auto-protocol | Incomplete/multiple-ECU frames rejected; hardware protocol matrix pending |
| ISO 9141-2 | Same **generic** commands through compatible ELM firmware | Slow init/timing may vary; not verified in vehicle |
| ISO 14230-4 KWP2000 | Same generic emissions commands through compatible ELM | Firmware/vehicle support differs; not verified |
| SAE J1850 PWM / VPW | Same generic commands where hardware physically supports J1850 | Many budget dongles do not; no physical validation |
| SAE J1939 (heavy vehicles) | Not implemented | Needs separate protocol and safety review |
| UDS/ISO 14229 ABS, SRS, BCM, TCU, OEM enhanced codes | Not implemented | Manufacturer data, gateway auth, security restrictions and licensing may be required |
| DoIP/ISO 13400 | Not implemented | Network discovery, routing activation and UDS over IP required |

## Data coverage
- Read-only standard PIDs: PID masks (00/20/40), MIL/DTC count, engine RPM, vehicle speed, coolant/intake temperatures, load, MAP, throttle, air flow, fuel trims, ignition timing, fuel level, control module voltage.
- Fault codes: generic stored/pending/permanent modes 03/07/0A with checks for malformed and ambiguous responses.
- **Not included:** read/write VIN, ECU reprogramming, DTC erasing, service reset, steering calibration, DPF regeneration, injector coding, active actuator tests, remote access.
- Virtual ELM test lab: healthy CAN, DTC-fault CAN, old ISO, missing sensor data, malformed DTC, plus full UI integration tests and decoder fuzz.
- No real telemetry storage; simulation is explicitly labelled **SIMULATED**. Any future vehicle log requires opt-in, retention/deletion controls and privacy review.

## Automated gates before human acceptance
1. \`npm run verify:bundle\`, \`npm run check\`, \`npm test\`, \`npm run build:pages\` on CI.
2. Compile and run Java \`PolicySmoke\`; native Java plugin compile against Capacitor and Android SDK.
3. Build separate Android debug package \`eg.altabloh.obdpreview\`, upload APK plus SHA-256 build-info manifest; do not treat debug signing as production signing.
4. Test negative cases in CI: no arbitrary AT/UDS/Mode 04, unknown PID, malformed/fragmented frames, missing data, no-data DTC not presented as zero-fault, unsupported BLE profiles.
5. Test manual/automated code reference and virtual demo. No hardware is required for automated gates.

## Future physical acceptance (cannot be truthfully completed remotely)
When devices are available **at the end**, not now: use a parked vehicle, obtain owner consent, test at least one representative Classic, BLE, Wi-Fi and USB adapter with different chipset/firmware, and several vehicle protocols where available. Compare raw frames and displayed values against a known-good licensed scanner. Verify pairing cancellation, permission refusal, ignition off, no-data, lost power, hotspot without Internet, ECU multi-response, cold/warm engine safety, and no data loss to app after upgrade. Record model, phone API level, firmware, vehicle protocol, test result, and observed failure without uploading VIN.
Until then, **do not merge or publish as a production diagnostic tool**.

## Sources
- Android RFCOMM pairing: https://developer.android.com/reference/android/bluetooth/BluetoothSocket
- Android BLE characteristics: https://developer.android.com/reference/android/bluetooth/BluetoothGatt
- Android permission levels: https://developer.android.com/develop/connectivity/bluetooth/bt-permissions
- Android 17 local-network permissions: https://developer.android.com/privacy-and-security/local-network-permission
- USB drivers: https://github.com/mik3y/usb-serial-for-android
- Capacitor plugin availability: https://capacitorjs.com/docs/plugins
