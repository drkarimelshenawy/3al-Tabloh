# Phase 08 — parallel checkpoint: diagnostics, recognition and templates

Starting head: ab5d195378c1edf4656768a5e6aa0548c4279147. Phase 07 remains independent; no design files changed. No new sensor watches, services, persistence or cloud calls.

## Live cockpit increment (32, 33, 55, 57)
The existing foreground System Health disclosure now presents actual GPS accuracy and age at display time, with stale samples suppressed and approximate permission distinguished. Coordinates and raw OBD values are never stored by this increment. Suggested checks are based on existing channel status: GPS permission/service, adapter power/transport, and network availability. They are local bilingual text; no automatic repair or connection changes. No Internet reachability claim is made from navigator.onLine. Existing GPS/OBD listeners and expiry timer are reused. Offline cache revision moves from 219 to 220; app version unchanged.

## Isolated rules (11, 47)
recognizeVehicle accepts caller-supplied existing per-vehicle adapter bindings and a recent connected classic/BLE address observation. A unique exact binding gives a candidate, not proof of the physical car; ambiguity, stale data, unsupported identity and active-trip conflict prevent selection. No Wi-Fi endpoint or Bluetooth name matching; no production adapter, database selection, profile writes or VIN collection. Device validation and identity stability still required.
automationTemplates supplies eight disabled editable starter rules using existing allowlisted actions. These are policy definitions, not a production editor or persistence. No template executes until explicitly configured and enabled; handler integration, conflict tests on live services, durable history and explicit authorization remain open.

## Existing functionality discovered during audit
assets/trip-session.js already owns opt-in automatic trip start, manual pause/finish, native status and vehicle selection; its existing trigger uses the selected speed event and must be hardened against repeated/stale samples and unverified vehicle context before expanding automation. cockpit/speed-source.js already arbitrates GPS/OBD with freshness; no competing source manager was created. The existing trip owner and parking UI must be extended rather than duplicated.

## Acceptance
New deterministic tests cover GPS diagnostic freshness/privacy and guidance, candidate matching/ambiguity/trip lock, and disabled templates. Verify final CI at the exact commit; no fresh Android hardware, performance, screenshots, signed APK or release evidence. This is not completion of the 86-section specification. Remaining production integrations, trip/parking/analytics, alerts, connectivity/power, persistence, safe recovery, UI and previous-stage integration are still open.
