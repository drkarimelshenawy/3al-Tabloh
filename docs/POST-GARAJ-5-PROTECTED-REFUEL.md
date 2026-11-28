# Post GARAJ 5 — protected refuel contract

Baseline: `950d88414d41711264c487554c28a12645a44973`.

The following implementation is release-protected and may not be redesigned by shared UI work:

- `fuelDigits()` seven-segment display generator.
- The `.rf-machine`, `.rf-display`, `.rf-digits`, `.rf-entry`, `.rf-nozzle`, and `.rf-results` structure.
- Amount/liters mode and price calculations.
- Odometer validation, ±1 controls, and +50/+100/+500/+1000/+5000 quick increments.
- Transactional fuel save and odometer update.
- `assets/garaj-pro/illustrations/fuelheader.png` — baseline Git blob `3a23d78dad749e0558ff093981a2347cf78a6ac2`.
- `assets/garaj/Vehicle-UI/icons3d/assets_icons3d_fuel.png` — baseline Git blob `af0bfb7116338d85b073667c7feccb49627a68cb`.

Post GARAJ 5 changes only the outer page container: it restores the universal header, drawer and bottom navigation, safe areas and page scrolling. The protected machine subtree and calculations remain unchanged. The automated contract test must fail if the protected selectors, seven-segment masks, calculations, quick increments, or transaction call disappear.
