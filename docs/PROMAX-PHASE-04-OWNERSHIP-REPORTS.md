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

## Browser and packaging verification

The printable odometer table reads the same scoped rows as the dashboard.
There is no consumption estimate label when there is no sufficient evidence.
Manual trip journal writes now pass the stored, versioned envelope back to the
domain validator. Empty journals work; corrupted journals still block writes.
The existing IndexedDB schema and trip fee deduplication policy are unchanged.
The report module and trip store cache keys changed so old offline clients can
receive both fixes together.

For browser regression on a locally staged distribution:

    node tests/vehicle-report-browser.cjs
    node tests/maintenance-unified-browser.cjs
    node tests/maintenance-repair-browser.cjs
    node tests/fuel-energy-browser.cjs
    node tests/portrait-trip-update-browser.cjs

The existing Android core payload limit is 8 MiB. It was already exceeded before
Phase 04 on the integrated branch. No limit was raised, no first-install photo
or map payload was removed, and no APK was built. The native recorder's hardware
behavior is separate from the browser command simulation.
