# OBD modules: how the pieces fit

Read this before changing anything under `diagnostics/`, `assets/obd-*` or the
OBD parts of `cockpit/`.

## Data layer

`assets/obd-profile-store.js` (`TablohObdProfiles`) is the only place OBD data is
stored. Everything is per vehicle, keyed by the active vehicle id from the
Garage database:

- inspections (max 20, validated: ids, timestamps, transport, codes, DTC evidence
  with ECU addresses, readiness monitors, freeze frame, coverage)
- alerts (max 50, types `mil`, `new-codes`, `disconnect`, `threshold`)
- coverage measurements (protocol, adapter key, capability states, supported and
  observed PIDs)
- live captures (max 25 total, 5 per vehicle, 1000 samples each)
- adapter settings per vehicle

Nothing else writes OBD state. If a screen needs a new field, it goes through
`normalizeInspection`/`normalizeAlert` so the validation rules stay in one place.

## Reading layer

- `diagnostics/obd-pid-core.js`: PID catalogue and decoding.
- `cockpit/obd-transports.js`: Wi-Fi, Bluetooth Classic, BLE and USB serial
  transports plus the scan session that produces an inspection.
- `cockpit/obd-wifi.js`: the Wi-Fi transport details.
- `diagnostics/advanced-core.js`, `diagnostics/catalog-core.js`: code catalogue,
  validation of the curated file, search.

## Decision layer (pure, testable, no DOM)

| module | what it decides |
| --- | --- |
| `diagnostics/vehicle-history.js` | the per-vehicle timeline and its filters |
| `diagnostics/obd-report-types.js` | quick, full, health and adapter reports, plus the short share text |
| `diagnostics/ecu-discovery.js` | which modules answered, from which address, with which codes |
| `diagnostics/obd-clear-dtc.js` | whether a clear request is allowed at all |
| `diagnostics/vehicle-health.js` | the readiness gauge, the tire diagram and the sticker comparison |
| `diagnostics/connection-diagnostics.js` | the session counters and the technical summary |
| `diagnostics/obd-data-controls.js` | what is stored, the export payload, the privacy statements |
| `assets/obd-monitor-session.js` | the background monitoring session and its thresholds |

Each one exposes its rules through `module.exports` so a test can call it without
a browser, and guards its DOM half behind `if(!root.document)return;`.

## Screen layer

`diagnostics/index.html` holds the diagnostics document with these views:
`#overview`, `#connection`, `#obd-settings`, `#obd-alerts`, `#obd-history`. The
view switching lives in `diagnostics/connection.js`; adding a view means adding an
entry there plus the markup and a link in the overview context strip.

Overview sidebar panels: inspection history (`smart-obd-reports.js`), technical
reports, discovered modules, vehicle health, data and privacy, and the clear-DTC
panel that stays hidden unless the flag is on.

`cockpit/index.html` hosts AutoHome. `assets/autohome-card-layout.js` owns the four
slots and the card choices; each card registers itself as
`TablohAutoHomeCards.<kind> = register`. The OBD cards are `kind: 'obd'` in
`assets/autohome-obd-cards.js`.

## Rules the code follows

1. A value is shown only if a reading produced it. Empty states say what is
   missing instead of showing zero.
2. Anything unmeasured is labelled unmeasured: no default sticker pressure, no
   invented health score, no guessed module identity.
3. Nothing leaves the device on its own. Exports are files the user creates.
4. No ECU writes. Clear DTC is off by default and refuses without a transport,
   a stored scan and a parked vehicle.
5. Every cached file is listed in `sw.js` CORE and the cache revision in
   `package.json` moves with it.
