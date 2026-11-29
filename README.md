# ع التابلوه — 3al-Tabloh

Unified source repository for 3al-Tabloh Web/PWA and Android (Capacitor). See [architecture and release instructions](docs/UNIFIED_SOURCE.md).

## Baseline

- Product version: **v0.9.9.1-RC2**
- Production site: https://al-tabloh.web.app/
- All **27 deployable website files** were fetched from the published
  site and individually checked against SHA-256 hashes from the
  owner's RC2 release archive, previously verified byte-for-byte
  against the live deployment.
- The original release archive additionally contains README.txt,
  CHANGELOG.md, FILE_HASHES.json and two preview PNGs; these five
  non-deployment files are not imported by this bootstrap workflow.
- GitHub commits **do not publish** to Firebase. No production deployment
  is configured.

## Development rules

Develop on a separate branch. Protect IndexedDB data migrations,
backup/restore, and the service worker update flow. Test changes on
a preview environment before production deployment.
