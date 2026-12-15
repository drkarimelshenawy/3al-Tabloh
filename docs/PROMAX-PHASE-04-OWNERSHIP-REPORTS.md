# Pro Max phase 04 — ownership report periods

The garage dashboard and printable vehicle report now use the same local
vehicle and date window. The ledger resolves linked fuel and maintenance
payments before date filtering, preventing duplicate costs across period
boundaries. Planned, generated, and fulfilled placeholders do not become
paid visits. The report does not inspect or depend on another vehicle's rows.

Only chronological odometer intervals with both endpoints inside the period
count. Future points, another vehicle, and missing values do not qualify.
A drop or conflicting same-time reading breaks the interval; the report avoids
normalizing period costs by distance when that evidence conflicts. Genuine
zero and unavailable distance remain distinct. Fuel estimation uses only
readings inside the selected window and retains the pre-existing separate
fuel families and full-fill/estimated labels. The purchase summary separates
petrol from diesel even though both use litres; CNG and charging keep their
own units. Unknown legacy types are not guessed. These are purchased amounts,
not fuel or energy consumed while driving.

CarMate and MyCar Pro archives were checked for directly reusable report/fuel
asset entries; no app code, proprietary format, or assets were imported in
this batch. The existing reports, garage ledger and trip evidence store remain
the data owners. No schema migration, sensor change, new persistence, map
change, or APK publication.

    node --test tests/promax-ownership-period.test.cjs tests/promax-fuel-intervals.test.cjs tests/promax-trip-coverage.test.cjs
    npm run verify:bundle

This batch covers report periods, registered costs and odometer evidence.
Remaining phase scope should be tracked separately: vehicle/maintenance
workflow and trip UI review, and any changes to mixed-energy reporting.
