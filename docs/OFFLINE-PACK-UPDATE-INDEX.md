# Offline pack update channel

Android's weekly WorkManager job reads metadata only, for devices with installed
app-managed packs. Nothing is downloaded automatically. Users can turn the
weekly check off or run a check from Navigation settings > Offline maps >
Installed pack updates. Notifications are grouped and quiet, and require the
existing Android notification permission. A missing index is not a clean
bill of health; an empty published index means no replacement was announced.
Android schedules inexactly, and force-stop prevents execution until relaunch.

Publish a JSON document at `offline-data/update-index.json` on the existing
Cloudflare map deployment. If missing there, the app reads the same path on
`feat/altabloh-promax-data` in the official GitHub repository. No credential or
client data is sent. Both URLs are fixed; redirects are refused. The request is
limited to 256 KiB. The initial feed is empty until a release supersedes a
known installed edition.

```json
{"schema":"tabloh-offline-updates/1","packages":[]}
```

For each genuinely published successor, include:

- `kind`: `map`, `search` or `graph`. `key` is the existing dated ID without its
  final date tag (e.g. `eg-c-map`, `eg-c-search`, or `eg-delta-routing`).
- `targetId`: the immutable, dated replacement package ID.
- `sha256`: digest of the **installed** payload: map PMTiles, uncompressed
  search database, or expanded routing TAR. `generation`: release YYYYMMDD,
  strictly newer than the installed release. If either revision is unknown,
  `replaces` must list the exact installed predecessor SHA-256.
- `downloadBytes`: the full PMTiles file or the **compressed** search/routing
  bytes. Set `available` true only after the publisher verifies the payloads.
  `reason` is a short publisher-written note. The app explicitly says so when
  no reason is supplied. Do not use an edited note to bump the generation.

Publishing the index does not authorize new payloads. The app enables the
download button only when that exact successor, payload digest and byte count
match a manifest already trusted by the current Android build. Otherwise it
shows the size and release note and explains that a compatible catalog is
required. Keep prior compatible map/search/route manifests available during a
release transition. This is not a remote code updater or a downloader for
arbitrary manifests. Existing offline data is never deleted by the check or
by accepting a queued replacement. No release is announced by the initial
index; real Android scheduler/notification behavior still needs device QA.
