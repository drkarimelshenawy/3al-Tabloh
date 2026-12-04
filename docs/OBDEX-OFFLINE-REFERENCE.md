# Offline OBD reference data

The catalog is an offline **reference**, not an assessment of an individual vehicle, a claim that a scanner can reach a controller, a repair procedure, or permission to clear a DTC. The reference does not add any commands, hardware support or network services. Android assets package the local files; the web shell precaches them for installed/offline use. Detailed examples are parsed on demand. No user search/code is sent to a remote service.

## Pinned sources

| Data | Version / evidence | Use |
|---|---|---|
| OBDex data ([CC0-1.0 data license](https://github.com/foerbsnavi/obdex/blob/9ba1ffa095f3140d9e21b985b322ddea3134bb60/LICENSE-DATA)) | GitHub Pages deployment of commit `9ba1ffa095f3140d9e21b985b322ddea3134bb60` on 2026-11-07 at 13:44:12 UTC; metadata says generated at 13:44:03.324 UTC | Preserved title index; selected generic powertrain examples. No imported application code. |
| [DTC Database](https://github.com/Wal33D/dtc-database) | Project declares MIT and includes 37 text data sources; public project documentation did not establish the third-party redistribution chain for those inputs | Not bundled. A project's top-level license declaration does not independently establish rights to redistribute all source material. |
| [OBDb](https://github.com/OBDb) | Maintainers explicitly request contact before a product ships with their data | Not bundled; first verify the exact year, model, engine, controller, transport and terms for each proposed read-only profile. No contact was made. |
| [AndrOBD](https://github.com/fr3ts0n/AndrOBD), [python-OBD](https://github.com/brendan-w/python-OBD), [ELM327 emulator](https://github.com/Ircama/ELM327-emulator) | Project references only | No code or data from these repositories was bundled by the catalog import. No external emulator is required for the data tests. |

The downloaded deployment inputs are 31,739,947-byte `generic.min.json` and 1,572-byte `meta.json`; their SHA-256 values are enforced by the script:

- Generic data: `b160e9ea689a1c0aebb67867c7b8c98c0287897ef929efc071683b6a27364a71`
- Metadata: `4af17dfa8fe8f9fcb29a1bfe9c405ef034317b27c60289bf4438173e163f6271`
- Generated detail pack: `2581c5627f10d83630608c42ab32e196a73c097dcaa95bbece1b69f23c00dfda`

## Coverage and exclusions

| Metric | Verified count |
|---|---:|
| Bundled English titles | 9,533 |
| Unique code IDs, also present upstream | 9,533 |
| Missing IDs / duplicate IDs | 0 / 0 |
| Titles equal to pinned deployment / changed upstream wording | 9,461 / 72 |
| Curated Arabic titles / titles using English fallback | 95 / 9,438 (~1.0% Arabic coverage) |
| Curated codes with bilingual explanations and upstream possible causes/symptoms in English | 29 |
| Upstream code rows not included in the detailed pack | 9,504 |
| Manufacturer packs, remote diagnostic APIs or prices in the new data | 0 |

The existing 579,041-byte flat title catalog is unchanged; its provenance caveat stays. Existing titles are not silently replaced by a newer source. The audit prints the 72 conflicting code IDs and rejects a conflict in the curated subset. The new 25,836-byte local detailed pack has bilingual summaries, upstream possible causes/symptoms in English (not probabilities), and related-code suggestions that do not imply co-occurrence. No imported repair instructions, foreign prices, severity/confidence scores or OEM procedures. Generic titles for body/chassis/network codes do **not** establish access to ABS/SRS/BCM. Machine-translated titles and case-specific diagnosis are out of scope.

## Reproduce

Acquire the pinned release outputs from the original service; the script does not make network requests. If upstream serves a newer deployment, the digest check will fail instead of accepting new contents automatically.

```sh
curl -fLS https://foerbsnavi.github.io/OBDex/generic.min.json -o /tmp/obdex-generic.min.json
curl -fLS https://foerbsnavi.github.io/OBDex/meta.json -o /tmp/obdex-meta.json
node scripts/import-obdex-reference.cjs \
  /tmp/obdex-generic.min.json /tmp/obdex-meta.json /tmp/obdex-reference-rebuilt.json diagnostics/codes.json
cmp diagnostics/knowledge-curated.json /tmp/obdex-reference-rebuilt.json
node --test tests/obdex-offline-reference.test.cjs
```

To update later, review and record a new source commit/deployment and both digests, compare against the existing index, resolve conflicting wording explicitly, revalidate the curated explanations, and update the regression digest and reported coverage together. Do not run the importer as a runtime, server or scheduled task.
