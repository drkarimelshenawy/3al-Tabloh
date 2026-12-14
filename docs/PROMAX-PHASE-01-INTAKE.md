# Pro Max — Phase 01: reference intake checkpoint

Development branch only. Base: `8bf46cd6956c6d08bd48801991312a0866a80dd7`; immutable backup: backup/altabloh-pro-pre-promax. Keep Pro QA and signing separate. The signed-once QA branch adds a workflow only. The two older Phase 07/08 integration branches have one divergent commit each; they are not assumed merged by ancestry. Reconcile relevant changes against the base before modifying overlapping production paths. No Main merge, release, APK, or app/cache version change.

## Reproducible offline intake

Run with Python 3 standard library, supplying authorized local reference ZIPs (not committed):
```sh
python scripts/promax/promax_inventory.py --carmate /path/CarMate.zip --horizon /path/HorizonNav-public.zip --baseline-brands assets/garaj/Catalog-Database/brands.json --output /path/new-review-directory
python -m unittest discover -s scripts/promax -p 'test_*.py'
```

Actual local run on both ZIPs (without baseline comparison): 3 focused fixture tests passed. SQLite quick_check returned ok; 1,953 profiles, 119 brands, 1,860 nonempty definition arrays, 1,304 nonempty initialization sequences, 2 duplicate normalized brand/name labels (not necessarily identical profiles). CarMate launcher: 112 makes, 1,024 model labels. Candidate inventory: 188 CarMate entries, 22 Horizon GLB files including vehicle parts and navigation objects, not 22 distinct vehicles. All candidate files hashed. No APK execution, raw diagnostic command export or runtime activation.

CarMate APK SHA-256: 0ff6babf19c57d35ddce9d9d2e5596afcc4572ac64e6ae6529deb7f4bafc9eab
Horizon APK SHA-256: d5e875c86ef67d84b19bef133c60a64b95701651026941bd80d78848adaa16eb

## Integration gates

- Existing OBD profile storage is for adapters and evidence; do not overwrite it. Review source licensing and individual commands/formulas, then define a separate data-only catalog and safe read-only allowlist. No ECU writes, automatic commands or guessed fitment.
- Existing Garage catalog is authoritative until exact and alias matching is verified; preserve existing keys, vehicle IDs, history and user choices. Label comparison is not a fitment proof. Source attribution lists VehiclesDB CC BY 4.0, UK OGL and other inputs; review exceptions.
- Existing Asset Manager allows PNG/JPEG/WebP only. Do not widen its allowlist indiscriminately. Review artwork credits, fonts and third-party terms per asset. GLB and SQLite need separate data validation and resource limits before any consumer is connected.
- CarMate radar file identifies OpenStreetMap and ODbL; preserve provenance, validate currentness and legal use before integration. Horizon asset reuse requires rights evidence. MapLibre Native, Valhalla, Leaflet and Photon are already in Pro: enhance current owners, not parallel engines.
- No third-party archive, binary, profile data or artwork is committed in this checkpoint. The review index is local, inert metadata only. No application UI is wired yet. Next: reconcile the two integration commits; run actual catalog diff with all current catalog sources; verify ownership/licenses; create validated candidate data packs and targeted tests; integrate only approved assets/profile metadata with existing owners.

### Offline package component readiness

The Android bridge already reports the shared routing graph and each map profile separately. When either of these fields is present, only an explicit ready value can support the aggregate installed claim. Missing or contradictory components cannot activate offline routing; legacy bridges without component fields retain the old explicit installed signal. A browser/bridge fixture is not proof of a real device download or of new regional coverage. No new map, geocoder or place database was added.
