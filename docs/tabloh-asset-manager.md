# Tabloh Asset Manager: first delivery contract

This phase provides the media-only manager, not a production CDN. There is no
approved external media source configured. `TablohAssetManager.EMPTY_MANIFEST`
is the shipped, trusted, empty catalogue until licensing and delivery are approved.
Do not call `open()` on remote JSON: `validateManifest` checks its shape, not its
authorship. A separately approved signed catalogue and anti-rollback policy are
future work; AppCore cannot override the allowlist or suggested digests.

The optional media store is the separate IndexedDB database
`tabloh-owned-optional-assets-v1`. It does not read or delete settings, user
photos, vehicles, saved routes, or offline package files. Existing embedded
fallbacks remain in their current locations. Map/route downloads continue to
use the native TripPackageStore; the optional image manager does not ingest
their tiles or archives.

## Catalogue shape (illustrative, not active)

```json
{
  "schema": 1,
  "revision": 1,
  "assets": [
    {
      "id": "registered-asset-id",
      "packageId": "collection-id",
      "category": "vehicles",
      "name": { "ar": "اسم", "en": "Name" },
      "description": { "ar": "الوصف", "en": "Description" },
      "version": "1.0.0",
      "minimumAppVersion": "1.1.5",
      "bytes": 2048,
      "mime": "image/png",
      "width": 48,
      "height": 48,
      "url": "https://approved.example.invalid/image.png",
      "sha256": "replace with lowercase 64-hex SHA-256",
      "dependencies": [],
      "license": "Asset-specific license",
      "source": "Verified provenance",
      "updated": "2026-12-11",
      "required": false,
      "delivery": "downloadable"
    }
  ]
}
```

IDs are stable lowercase letters, digits and dashes; no storage path is accepted
from the manifest. Package IDs group content but are not native executable modules.
Built-in categories: vehicles, motorcycles, themes, gauges, backgrounds, standby.
Initially only static raster PNG/JPEG/WebP are supported. Compressed/installed
bytes are equal for stored standalone files (IndexedDB overhead and decoded memory
are separate). 8 MiB/file, max 4096 pixels per dimension, up to 1000 entries in
one catalogue. A dependency must exist and be current before dependent download.
No ZIP, HTML, SVG, JS, DEX, Android binary or other active payload enters this store.

## UI contract

Use one manager instance in the app entry. `list()` and `info(id)` return
metadata, declared size, installed version/bytes, remaining bytes and status.
Statuses: available, update-available, installed, paused, downloading,
incompatible, newer-installed, version-conflict. Render the localized name and
description as text, and enable download only for available/update-available/
paused. `download(id, {wifiOnly, onProgress})` reports received/total bytes,
remaining bytes, percent, approximate bytes/sec and ETA. `pause(id)` aborts the
active transfer and keeps strong-validator partial data. `cancel(id)` discards
the partial. `remove(id, {protectedIds})` refuses entries still used by caller
selection or installed dependencies. `read(id)` returns the verified raster
Blob or null; when rendering use an image element and revoke the object URL
when replaced. No coordinates, URL parameters, credentials or referrers are sent.

HTTPS is limited to known origins supplied by the application, not by the
catalogue. Redirects, missing/wrong MIME, invalid image structure or dimensions,
oversize/incorrect lengths, mismatched SHA-256, bad ranged responses and decode
failures cannot produce an installed record. Browser image decode is required
in addition to header/dimension checks; production still requires licensed and
curated files, and browser/native security updates. Replacing an entry retains
its previous certified Blob until the final atomic IndexedDB transaction.
Same-version digest changes and downgrades are refused.

Resuming after page close requires a stable strong ETag and exposed CORS headers
(`ETag`, `Content-Range`); bytes are checkpointed periodically while the view
remains active. Unsupported servers restart a fresh download; in the absence
of a reliable Android Wi-Fi adapter, Wi-Fi-only fails closed. Storage estimates
are approximate. There is one transfer per foreground manager instance, not
Android background downloads, multi-tab locking, batch queue, whole-package
atomicity or a cross-section asset consumer yet. No reporting of background or
whole-map coverage is implied by tests. Run
`node --test tests/tabloh-asset-manager.test.cjs` for the mock transport,
transaction record, integrity, permission and interruption tests.
