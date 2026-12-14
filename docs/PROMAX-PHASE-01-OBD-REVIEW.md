# Pro Max 01 — OBD definition intake gate

Current development checkpoint: 0cd1916cfaeb447f2200c05841feb94a684383de. Existing read-only decoder inspected at blob bbd110ed9eb1902df8360c5146a4c8a7621ff450 (21 standardized Mode 01 PIDs). The existing decoder and transport are not modified.

Local run on the original authorized CarMate.zip, with SQLite quick_check successful:
- Database SHA-256 aad031e7f35c2e2f79ed51e479414f3dad970f90c0260b5eb2d779e796036c51.
- 1,953 profiles; 1,860 contain definitions; 1,304 contain initialization text.
- 345,615 definition rows, not distinct sensors. 5 exact standard labels match the current decoder, 92 other two-byte Mode 01 labels, 345,227 other service/length rows, 291 noncanonical command labels. Classification is lexical only, not validation of formulas, transport, fitment or safety.
- 1,856 profiles contain other-service rows. 5 contain an exact known standard label.
- 3 focused Python tests passed on the exact script blobs. No commands, formulas, headers or source records exported. No source database committed and no vehicle connected.

Run: python scripts/promax/promax_obd_review.py --carmate /path/CarMate.zip --output /path/new-obd-review.json
Tests: python -m unittest discover -s scripts/promax -p 'test_promax_obd_review.py'

Next: obtain per-source redistribution clearance and vehicle/ECU evidence, review commands and formulas individually, design a data-only catalog that cannot select a transport or bypass the existing read-only capability checks, test with recorded fixtures and supported adapters. A matching label is not approval to use the reference's decoder or initialization sequence. The actual production import remains open.

Visual work is kept separate: the branch already contains the owner-requested per-design 98% gate, all-32 theme application browser coverage documented by the existing review, and the Signature paired instrument fix. None of those are a claim of 98% visual parity or physical Android acceptance. This checkpoint does not touch their files.
