# Workshop assistant beta gateway (disabled scaffold)

An optional isolated Cloudflare Worker for **general automotive questions**, separate from the local vehicle maintenance search and any user-supplied personal credentials. Nothing has been deployed, no provider key configured, and no live AI request made. Enabling the beta is an operational decision, not something the Android app does.

## App contract

* Endpoint: `POST <approved HTTPS origin>/v1/workshop/ask`.
* Content-Type: `application/json`. Body: `{"question":"When should I check my oil?","language":"en"}` (`ar` or `en`; 700 characters, 4 KiB maximum).
* Use `credentials: "omit"`. No bearer token or personal AI key from the app; use the page's actual Origin. Do not send conversation history, vehicle records, VIN, telemetry, or automatically transfer a local-search question into the beta.
* HTTP 200: `{"answer":"...","provider":"workers-ai"}` or `{"answer":"...","provider":"openrouter"}`. Render as plain text. The provider, not the official manufacturer or vehicle datastore, authored this answer.
* HTTP 429: `{"error":"limit"}` and `Retry-After`. Show the local-search option; do not auto-retry. HTTP 503: `{"error":"unavailable"}`; request intentionally not served. HTTP 400/403/404/405: `{"error":"invalid"}`. An offline device will see a network failure instead of HTTP.
* Show an explicit notice before sending: only the typed question goes to the hosted provider; keep personal data out and distinguish general guidance from actual records. The current fallback providers are Cloudflare and OpenRouter. Never bridge local records to them. No question or answer is logged or stored by this gateway; confirm provider and platform policies separately.

## Trial cap and failover

* The server shares one atomic budget: a maximum of 100 admitted questions/day, 15/minute globally, plus 6/day and 2/minute per client IP (users sharing a NAT share the allowance). Each IP is HMAC-pseudonymized with a secret and UTC-day key, with expiring counters removed on the next active reservation. Raw IP, emails, vehicle identifiers, and messages are not stored. Cloudflare's trusted ingress supplies `CF-Connecting-IP`; don't proxy from untrusted Workers or use this implementation outside Cloudflare as-is.
* Only providers explicitly approved in server configuration are enabled. Workers AI uses a single reviewed text model, with a ceiling of 80 attempts/day, 12/minute. OpenRouter uses only `openrouter/free` with no paid fallback, zero-price constraints and data-collection/ZDR filters, at most 30 attempts/day and 10/minute. It is one approved account/key, not a key pool. Limits count attempts including failures.
* OpenRouter's free quota covers all free variants on the account, not a fresh quota per model. The free router can choose from eligible free models but cannot bypass the account cap. If one approved **provider** is exhausted or temporarily unavailable, the other can be tried under its own allowance. Provider throttles trigger a shared cooldown. There is never a paid fallback, automatic account rotation, or unbounded retry.
* This is a modest public beta, not an unlimited service. CORS is not authentication: enforce platform request/WAF limits for a public endpoint; add app attestation or verified accounts if abuse requires it. Only non-user observability/aggregate health should be monitored.

## Before operator rollout (no rollout performed)

1. Confirm the Cloudflare account is on **Workers Free**, that no paid AI Gateway or unified billing is configured, and that the selected model is still available on Free and permitted for public app traffic under its upstream terms. Cloudflare's published allowance is account-wide, and other Workers can consume it. Keep `WORKERS_AI_FREE_PLAN_CONFIRMED=false` on an account whose plan/model cannot be verified. See [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and the [Mistral model catalog](https://developers.cloudflare.com/workers-ai/models/mistral-small-3.1-24b-instruct/).
2. For OpenRouter, confirm the service and model provider terms allow the intended shared end-user beta and configure only an approved server-held key. Review provider privacy and safety-retention settings; do not weaken privacy filtering to obtain a response. Without approval and configuration leave `OPENROUTER_FREE_APPROVED=false`. See [Free Models Router](https://openrouter.ai/openrouter/free), [free limits](https://openrouter.ai/collections/free-models/) and [provider routing controls](https://openrouter.ai/docs/guides/routing/provider-selection).
3. Set only the real PWA and verified Android WebView Origin(s) in `ALLOWED_ORIGINS` (exact comma-separated values). Provision a generated 32+ character `RATE_HASH_SECRET` as a server secret; if approved also set `OPENROUTER_API_KEY` as a server secret. Do not include keys in code, APK, client config or remote config. Configure only an approved route; `workers_dev=false` and no route are intentional defaults. Keep message logging/tracing disabled. Complete published privacy disclosures and concrete review of third-party handling before making it available.
4. Test preview over the intended route (CORS on Android WebView, supported language, budget, timeouts, quota exhaustion, denial, and local fallback). Then, and only then, set `AI_TRIAL_ENABLED=true` and supply the reviewed gateway URL to the frontend.

## Local tests

Run `node --test worker.test.mjs` (Node 24+). The tests use fake upstreams and an actual in-memory SQLite database for the reservation ledger; they do not execute Wrangler deployment or live provider calls.

### 3al-Tabloh integration

The installed Android app and PWA deliberately keep the trial off by default. Their frontend only sends to the already trusted AppCore HTTPS origin at `/v1/workshop/ask`; exposing this Worker behind that path requires explicit routing in AppCore. Enable the `workshop_ai_trial` AppCore flag for each verified platform only after routing, terms, privacy, and live release checks pass. The flag contains no provider URL or credentials.
