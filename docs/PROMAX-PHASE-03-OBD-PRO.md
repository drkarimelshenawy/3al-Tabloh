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
