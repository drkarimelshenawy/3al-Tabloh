# Phase 08 — parking and trip completion increment (14, 16, 24, 25)

Base: 1e6f4ca29c77d0e39fcf446175d742ef0f19f619. Its Web data safety checks passed.
The existing trip session and parking UI are extended, not replaced. No new tracker, background service, database, location export or cloud endpoint.

- Optional finish suggestion defaults to off. In foreground Drive Mode, a running trip with a known trip/vehicle ID requires at least 120 seconds of distinct, fresh stationary speed samples (<=2 km/h), same source and trip, gaps <=5 seconds. Existing driving-safety mode suppresses the hint. Missing, stale, moving, changed or hidden context clears the evidence. This passive text is in the trip manager, not a popup, notification or finish command. A long stop may still be traffic; the user must explicitly finish.
- Saved-trip history exposes a voluntary expandable summary with validated start/end, elapsed time, recorded duration, measured distance and estimated recorded average. Unverified metrics remain unavailable. In cockpit, opening requires recent <=2 km/h evidence, no running/paused trip and no active driving-safety lock; moving/unknown speed and visibility changes close it. Zero speed does not prove parking. No automatic summary popup, fuel estimate or financial write.
- Parking capture uses existing explicit user-initiated location capture and journal. It verifies the same known vehicle before/after the location request; a changed or absent selection cancels capture. Acquisition timestamps (not redraw times) are used for speed evidence, and ordinary parking fixes require ordered distinct samples within 15 seconds. Existing last-parking cards and history show actual saved accuracy or unknown. No automatic parking save, tracking, new schema or new synchronization behavior.
- Cache revision 222; app version unchanged.

Tests: phase08-trip-insights.test.cjs and phase08-parking-safety.test.cjs; final CI status must be checked. Physical device and road testing, configurable stop duration, automatic parking opt-in, trip notes/categories/sharing and fuel/maintenance integration are still open. No Android build, screenshots, Phase 07 merge or release.
