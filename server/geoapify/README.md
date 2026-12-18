# Optional Geoapify routing gateway (pilot)

An independently deployable Cloudflare Worker with a SQLite Durable Object on Workers Free. No VM, paid binding, routing
credentials in the APK, or direct Geoapify requests from the app. The gateway
is off until the owner configures the Worker secret `GEOAPIFY_API_KEY` and
builds Android with `TABLOH_GEOAPIFY_ENDPOINT=https://<approved-worker-host>/route`.
The automated tests are entirely synthetic; they do not deploy or use credits.

Only opt-in online passenger-car routing, exactly two points in the existing
Egypt pilot bbox. It translates the existing app POST JSON into one Geoapify
request. `alternates` is accepted for app compatibility but the pilot returns
one route. Motorcycle and multi-stop support stay on existing routing
paths. No traffic claim. Turn metadata is mapped to the app's existing OSRM
shape; Geoapify does not list Arabic instruction text as an API language.

The app sends start and destination coordinates only when using this online
provider. Selected GPS coordinates may be the start; the payload contains no
account/vehicle ID, location history, or credentials. The quota object persists only hourly counts and short-lived request timestamps,
not route data or any user identifiers. The Worker sends no account identifiers upstream, avoids application
logging/caching of requests and responses, and returns no raw provider error
or query metadata. Disable edge, connector, and APM logging of query strings
and request bodies before exposing any route service. Geoapify still processes
the requested coordinates under [its privacy policy](https://www.geoapify.com/privacy-policy/).
Never use real-location inputs for integration probes. In app route
presentation, keep visible **Powered by Geoapify · © OpenStreetMap contributors**,
linked to [Geoapify](https://www.geoapify.com/) and
[OpenStreetMap copyright](https://www.openstreetmap.org/copyright).

[Geoapify Free](https://www.geoapify.com/pricing/) advertises 3,000 credits/day
and up to 5 requests/second across the account. [Routing credits](https://apidocs.geoapify.com/docs/routing/#how-routing-credits-are-calculated)
are based on route legs, with additional credits for long routes and optional
details; 3,000 credits does not mean 3,000 guaranteed routes. The Worker uses
a per-isolate guard plus a required global counter: four requests per rolling
second and a conservative rolling daily request ceiling (2,000 by default).
The gateway fails closed if global admission is unavailable and honors upstream
429 backoff. This counts **requests through this gateway**, not all Geoapify
account usage or the exact credits of long requests; use a dedicated project
and check the provider dashboard. Origin restrictions prevent ordinary
cross-origin browser use but are not authentication; a public endpoint can be
called directly. Before distributing configured builds, keep the
provider account on Free, restrict the Geoapify key to required APIs where
available, use provider/account quota controls and externally applied abuse
limits if available, and monitor credit usage. Do not put a shared password
or provider key in the Android client. The Worker does not retry or fall
through to any other provider.

```sh
node --test tests/geoapify-routing.test.cjs tests/geoapify-quota.test.cjs tests/configure-valhalla-routing.test.cjs
```

The quota binding requires a [SQLite-backed Durable Object](https://developers.cloudflare.com/durable-objects/platform/pricing/) available on Workers Free. Confirm the deployment is on Free; then set the Worker secret using the Cloudflare dashboard or `wrangler secret put GEOAPIFY_API_KEY` without exposing the value in chat, the repo or the Android binary. Redeploy and make a synthetic route probe within this gateway before updating any packaged build.
