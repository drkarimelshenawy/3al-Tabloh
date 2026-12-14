# Pro Max Phase 01 — catalog reconciliation checkpoint

Read-only baseline at 4cbd15a7d5095a65ef9eec0b1cc384122b8a7f3e. Sources inspected: assets/car-catalog.json (1,713 rows, 1,652 normalized make/model labels), assets/garaj/Catalog-Database/brands.json (610 rows, 609 labels), assets/egypt-market-research-v1.json (300 rows, 299 labels). Union 2,074 normalized labels. The market file is research evidence, not fitment approval.

CarMate ZIP was reopened; the actual launcher JSON contains 1,024 unique normalized pairs and 16 explicit make aliases. A preliminary cross-environment comparison using 32-bit fingerprints found 516 overlapping and 508 unmatched labels; no collision within the reference fingerprints or multiple baseline labels for a matching fingerprint were detected. The independent transfer verification did not complete, so these counts are provisional; do not import using hashes or interpret them as new vehicles.

The new exact-string comparison CLI does not change catalog IDs, infer vehicle type, approve fitment, or auto-merge. It retains source/kind evidence and aliases for review. Run locally with the authorized reference and a checkout:

```sh
python scripts/promax/promax_catalog_review.py --carmate /path/CarMate.zip --car assets/car-catalog.json --garage assets/garaj/Catalog-Database/brands.json --market assets/egypt-market-research-v1.json --output /path/new-catalog-review.json
python -m unittest discover -s scripts/promax -p 'test_*.py'
```

Four focused fixture tests passed locally and the real reference parsed all 1,024 pairs. Full exact-string comparison against the three actual repository files together remains pending in a shared checkout. No source assets, executable commands, catalog rows or runtime consumers were changed. The 22 Horizon GLBs include bodies, component meshes and navigation objects. CarMate credits cover selected scenery only; preserve attribution and do not assume all assets are cleared. Phase 01 remains open.

Source-evidence follow-up: of 516 exact labels, 491 are present in the passenger-car catalog sources; 25 only match other vehicle types or market research. The remaining 508 are exact-label unmatched. The 16 source alias hints currently yield zero additional verified car-label suggestions under a conservative single-target comparison; no automatic additions, fitment approval or vehicle data changes.
