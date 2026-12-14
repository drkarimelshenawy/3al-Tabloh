# Tabloh Chat — phase 01 foundation (not deployed)
Bot: @TablohChatBot. Telegram first; no WhatsApp runtime or paid provider.
Base: feat/altabloh-promax at 3760c53690395e05c33ff4e1ba5805cc4741b0e1. Independent feature branch; do not merge without reconciliation with feat/altabloh-promax-data.

## Verified existing application boundary
assets/data-services.js is an IndexedDB transaction service; assets/core-services.js validates records, fuel quantity, financial links and odometer consistency. assets/drive-sync.js is a three-way Drive journal, not a live account API. assets/appcore-registered-accounts.mjs registers accounts with AppCore; registration does not imply access to vehicle data. src/app is the source of assets/app.js. Never expose Google Drive backups or access tokens to chat.

## Implemented
Plain-text command routing, Egyptian Arabic expense command and Arabic digit normalization, private Telegram update validation, scope checks, explicit expense confirmation, honest queued vs committed states, webhook secret and 64 KiB cap, outbound Telegram send adapter with 429 retry metadata. No external package or AI dependency.
Run node --test tests/tabloh-chat-core.test.mjs (Node 20+). Nothing starts by importing this module.

## Required before enabling
Implement durable atomic link store: authenticated app issues high-entropy one-time code (store hash only, short TTL), Telegram claim is actor-bound, app explicitly confirms actor before activation; claim must return true ONLY for an active confirmed link. Revocation and scope checks must be enforced again on every gateway and intent transaction. Never trust account IDs from message content.
Implement durable unique (channel,eventId) queue and outbox; enqueue resolves true only after commit or existing durable duplicate; use persistent per-chat/global throttles and honor retry_after, bounded retry and expiry. Never use GitHub Actions as hosting.
Implement intent store: one-time expiring confirmation token bound to actor, account, link, selected vehicle, amount and description; commit atomically/idempotently; cancel atomically; revalidate account, vehicle and scope at commit and application. A queued operation is not a saved record. Use original app transaction services; do not create separate financial ledger or count fuel/maintenance twice.
Implement gateway with minimal opt-in sync, explicit selected vehicle, account isolation, versioning, conflict handling, deletion/revocation, no raw VIN, plate, locations, attachments, access tokens or backup contents by default. Reads show the timestamp of real data. Fuel entry requires quantity/price and vehicle data, not just amount. No live OBD or vehicle controls over chat.
Implement app UI and privacy notice, Android/web sync and Mini App with server verification of Telegram initData. WhatsApp remains off until its pricing and zero-spend policy are resolved.
Deploy only after free-tier limits and persistence are verified, no billing enabled, abuse controls, monitoring, backup/restore and end-to-end tests pass. Telegram and hosting availability are not guaranteed; app remains independent. Keep bot token and webhook secret only in runtime secret store, never APK or git. No actual token, hosting, webhook registration or customer data in this change.
