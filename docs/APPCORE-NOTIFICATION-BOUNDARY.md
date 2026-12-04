# AppCore notification boundary
- For Android, the AppCore registration and topic paths follow Android notification permission and app-wide notification status. Existing OS channel settings remain respected. The old separate AppCore toggle no longer gates registration or verified update notices.
- For supported Web browsers, AppCore registration follows site notification permission. No permission prompt is requested from a background heartbeat. A revoked site permission immediately prevents foreground display and queues subscription cleanup. Restoring permission permits registration again.
- Local app reminders are separate, default on for a missing preference, and keep an existing local opt-out. They still need system permission for device delivery.
- No change to AppCore admin policies, verified update eligibility, update deduplication, account permissions, app identity, package version or signing.
- These are source changes for the next release. No update or notification is sent by this branch.
