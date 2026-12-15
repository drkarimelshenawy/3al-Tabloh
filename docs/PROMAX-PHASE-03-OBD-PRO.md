# Pro Max Phase 03 — OBD Pro: evidence and vehicle isolation

## Implemented in this batch

- AutoHome, Vehicle Health and the saved-scan assistant share the same interpretation of archived OBD evidence. Each code group (stored, pending and permanent) and the malfunction indicator must be verified before describing a scan as having no observed codes. A positive code or indicator survives incomplete coverage.
- AutoHome module voltage is a fresh live PID 42 reading in volts for the selected vehicle only. It disappears on timeout, disconnect, hidden tab or vehicle change. It is not an estimate of battery or charging-system health.
- Saved history cannot arrive late from the previously selected vehicle and overwrite the UI. Save/delete completion refreshes the displayed inspection. No new data is persisted and no permission or command changes are included.
- The existing offline reference index stays advisory. No third-party adapter initialization, proprietary command, tuning, firmware, coding or clear action was added or enabled.

## Verification

Run `npm run qa:android:bundle` for syntax, repository tests, and the packaged Android web payload (not a native APK or device run). The targeted tests cover missing and partial code groups, positive evidence, vehicle-switch races, voltage freshness/source, archived alert failure and the AutoHome widget's event lifecycle.

Acceptance on a parked vehicle remains separate: confirm a known compatible adapter and vehicle, check each enabled transport and its disconnect/reconnect behavior, check two garage profiles if available, and confirm saved scans never cross vehicles. Review any custom profile only against independent source authorization and recorded vehicle/ECU evidence before even considering enabling it. No compatibility claim is made for all models.

## CarMate source audit (local, original archive)

SQLite quick check passed. Of 1,953 profiles and 345,615 definition rows, only five rows exactly matched a command label already in the existing safe decoder. All five came from profiles with initialization text and had dedicated header, formula and decoding fields. These are counts of fields present, not a claim about their effects or equivalence. The review tool now records those barriers without exporting field values or profile identities. Five Python tests passed, including parity with the production allowlist. No reference profile is approved on this evidence alone.

## CarMate offline lookup

Diagnostics → Vehicle profile reference → Open CarMate reference. The built-in index
includes 1,953 reference profiles across 119 source brand labels. The total count
of 345,615 source definitions is metadata, not a count of supported readings.
The UI exposes source model names, definition counts, and a fixed vocabulary of
generic sensor-name matches. Exact sensor-name overlap does not verify equivalent
units, decoding, vehicle fitment, or live support. The Garage, scanning,
fault clearing and live transport do not read the index. Manual JSON import still
works, and the built-in pack ships with Android web assets and the web offline cache.

Reproduce using the authorized CarMate archive (database SHA-256
`aad031e7f35c2e2f79ed51e479414f3dad970f90c0260b5eb2d779e796036c51`):

    python3 scripts/promax/promax_obd_review.py --carmate CarMate.zip --reference-index --output /tmp/carmate-reference.json
    cmp /tmp/carmate-reference.json diagnostics/carmate-vehicle-reference.json

No database, adapter initialization strings, commands, headers, formulas, thresholds,
or free-form definition text are bundled. No CarMate profile is activated.

### Local adapter replay

The existing read-only snapshot path now has deterministic replay cases for
plain responses, 11-bit CAN and 29-bit CAN. The production decoder and both
Vehicle Health and powertrain evidence views are checked together. Unknown
or failed replies are not zeros, genuine zero stays visible, disconnected
readings disappear, and simulated rows, wrong units and invalid sources do
not become live values. The fixtures are synthetic and contain no vehicle,
adapter identifiers, or real telemetry. They do not qualify a CarMate profile.

    node --test tests/promax-obd-replay.test.cjs

### Standard optional live readings

Diagnostics can now display absolute barometric pressure, relative throttle
position, and accelerator pedal position D when the connected vehicle
advertises the individual Mode 01 readings. Use **Detect sensors**, then
the existing read controls while parked. The default basic polling loop,
vehicle data, and native command policy are unchanged. Missing, truncated, or
conflicting replies do not produce guessed readings. The optional poll stays
subject to the existing parked/visibility and time budget. These are standard
readings, not CarMate-specific profiles; none of those profiles are enabled.
Formula reference: [python-OBD command table](https://github.com/brendan-w/python-OBD/blob/master/obd/commands.py)
and [decoder source](https://github.com/brendan-w/python-OBD/blob/master/obd/decoders.py).

    node --test tests/promax-obd-optional-standard.test.cjs
