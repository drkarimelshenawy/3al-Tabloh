# OBD data: where it comes from and under which licence

## Code catalogue

| data | file | source | licence | how it is used |
| --- | --- | --- | --- | --- |
| Code index (9,533 codes, one-line English descriptions) | `diagnostics/codes.json` | OBDex by contributors, recovered from the earlier Tabloh resources (`source_url` in the file) | recorded in the file (`license`) | search and one-line descriptions |
| Curated detail (29 codes: English explanation, Arabic explanation, English causes and symptoms, related codes) | `diagnostics/knowledge-curated.json` | https://github.com/foerbsnavi/obdex/tree/9ba1ffa095f3140d9e21b985b322ddea3134bb60 | CC0-1.0 | the code card |
| Arabic causes, suggested checks and area (10 of the 29) | same file, `batches[0]` | same OBDex records | CC0-1.0 | the code card |

The curated file pins its source with `sourceSha256`, and
`tests/obdex-offline-reference.test.cjs` pins the file's own SHA-256 so a silent
edit fails the suite.

### What the Arabic batch added and what it did not

- **Arabic causes** are translations of the same record's `causesEn`, one to one,
  with the English kept beside them. They are not new claims about the vehicle.
- **Suggested checks** are marked `checksBasis: "derived-from-causes"`. They are
  inspection pointers derived from the source's own causes; the source does not
  contain them, and the record says so.
- **Area** is the system a code belongs to (timing, fuel, cooling, ignition,
  emissions, evaporative emissions, charging, transmission, sensors, air intake,
  turbo, EGR). It is a classification, not a diagnosis.
- The other 19 curated records keep their English causes and gained only an area.
  Nothing was written for a record the source does not describe.

## Knowledge and reference files

| data | file | note |
| --- | --- | --- |
| Manufacturer evidence notes | `diagnostics/manufacturer-evidence.js` | short, sourced notes; no per-vehicle claims |
| Curated knowledge file | `diagnostics/knowledge-curated.json` | see above |

## Data the app does not have

- No VIN storage and no VIN decode service.
- No TPMS source: tire pressures are shown only if a reading exists, and none
  does in this build.
- No performance measurements and no device matrix: nothing in this branch was
  measured on real vehicles or adapters.

## Device and adapter data

Adapter settings (transport kind, host, port, id, baud, label) are per vehicle and
stay on the device. The adapter fingerprint stored with a coverage measurement is
a one-way hash of the adapter's identifying fields, not the fields themselves.
