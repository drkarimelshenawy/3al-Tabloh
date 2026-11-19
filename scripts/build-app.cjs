'use strict';
/*
 * Build app.js by concatenating the original top-level source fragments.
 * The ordering and exact bytes are intentional: no runtime semantics change.
 * --check verifies that the committed production file was generated exactly.
 */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const sourceParts = [
  "src/app/01-foundation-routing.part",
  "src/app/02-alerts-and-drawer.part",
  "src/app/03-access-and-vehicles.part",
  "src/app/04-maintenance-ui.part",
  "src/app/05-vehicle-profile.part",
  "src/app/06-install-and-settings.part",
  "src/app/07-backup-and-drive.part",
  "src/app/08-service-workflows.part",
  "src/app/09-reports-and-boot.part"
];
const generated = Buffer.concat(sourceParts.map(p=>fs.readFileSync(path.join(root,p))));
const outputPath = path.join(root, 'assets/app.js');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(outputPath) || !fs.readFileSync(outputPath).equals(generated)) {
    console.error('FAIL: assets/app.js differs from the ordered source fragments.');
    process.exit(1);
  }
  console.log('PASS: app.js is byte-for-byte identical to source fragments ('+generated.length+' bytes).');
} else {
  fs.writeFileSync(outputPath, generated);
  console.log('Generated assets/app.js ('+generated.length+' bytes).');
}
