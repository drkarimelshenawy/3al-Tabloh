# Android Smart Update V2 notifications — next-release source change

Contract: AppCore f4d3981fc474694ace6d81ae2851a3005dda8916/docs/update-notice-v2.md.
Baseline: 1.0.8.3 candidate, 36bf3ecf270b20f638ba1a4313e9ba9d6f254383. No APK, release approval, deployment, or version bump.

The consent-bound existing topic manager adds the Android updates topic. The data-only service validates the payload, checks the existing production V2 release on the server, persists build deduplication, and routes foreground or resumed/tapped notices to the existing update-check page. The existing UI repeats the exact-build V2 lookup and retains verified download/install. The current client supports optional releases only; unsupported required/deadline/scheduled policies fail closed. Ordinary notifications and launcher source files are unchanged. No polling, scheduler or automatic installation. Android force-stop, OS restrictions, offline verification, and disabled channels can prevent delivery.

Pure Java policy tests: 28 cases run locally using javac/java. JS contract and source-wiring tests are added; native Android compilation, device FCM foreground/background/cold/warm tap, real permission handling, dedup persistence, channel and stale-notice reconciliation remain release acceptance gates. Do not dispatch the signed QA workflow before batching the remaining changes.
