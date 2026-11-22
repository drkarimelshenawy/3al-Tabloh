# MoCar 40.43 — Android native OBD transport batch 4

Date: 2026-11-22
Branch: feat/v4-mocar-obd-all-transport-20261122
Base: feat/v4-mocar-obd-wifi-native-20261122 commit 2a8bf57fd8528829a4df57a9d136e12d9b3c7c2c

## Implemented architecture
Unified one-shot read-only ELM327 measurement UI inside the existing cockpit, with four explicit user-selectable transport methods and no automatic connection:
- Wi-Fi TCP: existing bound private-IPv4 native adapter (unchanged).
- Bluetooth Classic: only pre-paired devices, RFCOMM/SPP.
- Bluetooth LE: short opt-in BLE scan, known Nordic UART or HM-10 UART GATT services/characteristics and notifications.
- USB OTG Serial: device selection, Android USB permission request and serial data via third-party USB driver library pinned to 3.11.0, allowing supported FTDI/CP210x/CH34x/CDC ACM/PL2303 chipsets. The dependency is fetched via JitPack during the Android build; no new dependency in hosted web.

Every transport sends only commands of Mode 01: 0105, 010C, 010D, 010F, 0111, 012F and 0142. Device initialization uses ELM adapter AT commands only (ATI, ATE0, ATL0, ATH0, ATSP0). This is not the same as clearing DTCs, running actuators, or writing vehicle calibration. No automatic polling, tracking, remote uploads or saved readings.

Android permission boundaries: Android 12+ Bluetooth CONNECT and SCAN; BLE scan is declared neverForLocation and may exclude some peripherals; Android 11 and below BLE scan may need fine location runtime permission; USB permission is explicitly granted per device. Android Web/PWA cannot use these native plugins.

## QA / restrictions
- Source code is original; no extracted MoCar DEX, MoCar server or credentials.
- A successful APK build and Lint is not real-world hardware certification.
- Compatibility with physical head units, all ELM327 clones, Bluetooth Classic pairing/security, BLE service variants, USB OTG wiring/drivers, firmware and ECU PIDs remains unverified until tested on actual hardware.
- The existing records in IndexedDB v6 are not modified.
- This feature branch remains Draft PR; never merge into main or deploy to production without QA.
- When Bluetooth is unavailable, the controls must stay disabled; unavailable PID data must show a dash.
