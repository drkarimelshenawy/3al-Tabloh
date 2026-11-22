# Chery Egypt Tiggo 7 T1EFL CKD — primary-source research checkpoint (2026-11-22)

**Research only; no model-specific reminders approved.**

- Primary URL (direct PDF on Chery Egypt domain): https://www.chery-eg.com/media/maintenance_schedules/Tiggo7-Pro-T1EFL-CKD_-_PM_Schedule.pdf
- Observed on 2026-11-22: HTTP-accessible, one-page PDF; document heading **Chery Tiggo 7 T1EFL CKD Periodic Maintenance Schedule**. This verifies a manufacturer-hosted schedule exists, **not** that every 2025/2026 Tiggo 7 Pro matches it.
- The schedule displays a 1,000-km initial column and recurring 10,000-km increments through 200,000 km, with month columns. It distinguishes I (inspect), R (replace), and other actions. Rows include engine oil/filter, air and A/C filters, spark plugs, brake fluid, coolant, transmission fluid and tire rotation.
- The extracted PDF text does **not** reliably preserve alignment between every item and interval column. **Do not derive item-level schedules from plain-text extraction.** Visually validate each row/column against the PDF before structured ingestion.
- Missing for acceptance: precise supported model years; generation/trim; engine code; transmission variant; Egyptian market VIN/fitment confirmation; source revision/effective date; rights/redistribution permission; operating-condition exceptions; independent review of the item/interval grid. Source title alone cannot fill these gaps.
- Gate decision: `fitment_approved=false`, `approvedForReminders=false`, `sourceTrust=PRIMARY_HOSTED_UNVERIFIED_FITMENT`. Keep all existing candidate records blocked; do not download/redistribute the PDF into the app or merge the entire research branch.
- This is independent from the cancelled manual pothole/road-log feature; no UI, code, data migration or user-data changes.
