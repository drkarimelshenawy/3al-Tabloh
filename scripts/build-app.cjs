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
// package.json is the release authority; check mode rejects stale tracked values.
const {version, cacheRevision} = require('../package.json');
if (!Number.isSafeInteger(cacheRevision) || cacheRevision < 4) throw Error('Invalid cache revision');
if (!/^(?:0|[1-9]\d?)(?:\.(?:0|[1-9]\d?)){3}$/.test(version)) throw Error('Invalid four-part version');
function syncVersion(file, pattern, replacement) {
  const p = path.join(root, file), old = fs.readFileSync(p, 'utf8');
  if (!pattern.test(old)) throw Error('Missing version marker in '+file);
  const next = old.replace(pattern, replacement);
  if (next !== old) {
    if (process.argv.includes('--check')) throw Error('Stale version in '+file+'; run npm run build');
    fs.writeFileSync(p, next);
  }
}
syncVersion(sourceParts[0], /const APP_VERSION='[\d.]+';/, "const APP_VERSION='"+version+"';");
syncVersion('assets/appcore-pair.mjs', /const webVersion='[\d.]+';/, "const webVersion='"+version+"';");
syncVersion('index.html', /<title>3al-Tabloh v[\d.]+<\/title>/, '<title>3al-Tabloh v'+version+'</title>');
syncVersion('assets/telemetry.js', /const VERSION='[\d.]+',/, "const VERSION='"+version+"',");
syncVersion('sw.js', /const CACHE='3al-tabloh-v[\d.]+(?:-r\d+)?'/, "const CACHE='3al-tabloh-v"+version+"-r"+cacheRevision+"'");
syncVersion('sw.js', /\/\* v[\d.]+:/, '/* v'+version+':');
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
