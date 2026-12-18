# 3al-Tabloh: private Egypt routing pilot

Keep the distributed APK and its downloaded route packs unchanged until a real
pilot meets the acceptance gate. The first candidate is an Always Free Linux
VM in an existing owner-controlled Oracle account, subject to capacity. This is
not a public-routing-provider fallback, and not a paid upgrade.

## Deployment checklist

1. Provision only a resource explicitly marked Always Free in the account's
   home region. Use an SSH key and restrict SSH to the operator. Do not expose
   either local application port (8002 or 8788); expose only HTTPS and, if local
   certificate validation needs it, the standard HTTP challenge port.
2. Reuse the existing full-country Valhalla graph, not the map/PMTiles or
   place-search datasets. Verify the downloaded archive's SHA-256 and bytes
   against the `graph` entry of
   `offline-routing-data/eg-egypt-routing-20261215/manifest.json`.
   Verify the decompressed graph against `installedSha256` and
   `installedBytes`. Retain OpenStreetMap attribution and ODbL notices.
   Use a host-compatible, digest-pinned official Valhalla build, configured with
   `mjolnir.tile_extract` pointing to the verified, uncompressed tar; docs:
   https://valhalla.github.io/valhalla/start/building/. If the host fails the
   actual graph smoke test, do not enable the APK flag or regenerate the graph
   as part of the pilot.
3. Keep Valhalla on `127.0.0.1:8002` (container ports, if used, must bind to
   loopback only). Run `node server/valhalla-pilot/gateway.cjs` with a
   supervised unprivileged Node 22+ process. Set
   `TABLOH_VALHALLA_LOOPBACK` only if the local listener is on a different
   port. The gateway listens on loopback only. Before serving the pilot,
   reverse proxy an owner-controlled HTTPS hostname to it. Do not enable
   request-body or coordinate logging. Keep private infrastructure details
   and credentials outside the repo. CORS for the Android WebView is not
   authentication; the bounded gateway is for a small pilot. Restrict pilot
   ingress to approved test participants without trusting a spoofable Origin
   header, and only publish more widely after operational review.
4. Verify `GET /healthz` and run
   `node server/valhalla-pilot/probe.cjs https://YOUR-OWN-PILOT/route 3`.
   It uses only fixed public-location fixtures, not saved user coordinates.
   Verify cold first request and p95 are at most five seconds, geometry and
   instructions are valid, and no request silently fails. Repeat after an
   idle window, after reboot, and on mobile data; also test the installed
   offline graph with no connection. These are release gates, not a claim
   about the speed of a not-yet-provisioned service.
5. Only after passing the preceding gates, build the signed pilot APK with
   `TABLOH_VALHALLA_ENDPOINT=https://YOUR-OWN-PILOT/route`. No public demo host
   or paid fallback. Until then no production endpoint or APK distribution.

The gateway and probe can be validated independently of Oracle. Unit tests use
a mock engine and do not establish live routing, graph coverage or availability.
