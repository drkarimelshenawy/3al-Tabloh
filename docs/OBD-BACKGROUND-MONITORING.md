# Background OBD monitoring

Status: the web-side session is implemented and tested; the Android foreground
service that drives it is **not implemented**. This note records the contract it
has to meet so the native half can be written and reviewed against something
concrete, and so nobody mistakes the session module for a background service.

## What exists

`assets/obd-monitor-session.js` (`TablohObdMonitor`) is the decision layer:

- `enabled(flags)` is true only when `TablohObdMonitorFlags.backgroundMonitor` is
  `true`. Nothing starts otherwise.
- `start({flags, vehicleId, now})` returns a session or `null`.
- `ingest(session, {pid, value, at}, now)` returns `{session, alerts}`. A reading
  is evaluated only if it carries a finite value and a timestamp no older than
  `STALE_MS` (30 s); anything else is counted in `session.ignored` and produces no
  alert. The module never reuses, interpolates or remembers a value.
- Thresholds are the three the alert log already understands: coolant (`05`)
  above 105 °C, engine speed (`0C`) above 6500 rpm, module voltage (`42`) below
  11.5 V. One alert per rule per `COOLDOWN_MS` (10 minutes).
- Raised alerts are shaped for the existing store (`type: 'threshold'`,
  `source: 'monitor'`) and land in the per-vehicle alert log through
  `TablohObdProfiles.saveAlert`, which is the same log the diagnostics screen
  reads and clears.
- `stop(session)` marks the end; `active(session, now)` goes false once the
  session has been quiet for four staleness windows (2 minutes).

The page side listens for three events and does nothing else:

- `tabloh-obd-monitor-start` with `{vehicleId}` starts a session.
- `tabloh-obd-reading` with `{pid, value, at}` feeds one reading.
- `tabloh-obd-monitor-stop` ends the session.

## What the native service must do

1. Start only from a user action. No boot receiver, no automatic restart, no
   starting because a previous session existed. The user's opt-in is the
   `backgroundMonitor` flag plus the explicit start.
2. Run as an Android foreground service with an ongoing notification in its own
   channel, so the user can see it and stop it from the notification itself.
3. Feed the web layer one `tabloh-obd-reading` per reading the adapter actually
   delivered, with the device timestamp. It must not synthesise a reading, keep
   polling after the adapter disconnects, or replay a buffered value.
4. Stop when the user stops it, when the adapter connection drops for longer
   than the staleness window, when the vehicle session ends, or when
   `active()` returns false. Stopping must remove the notification.
5. Write nothing on its own: the alerts it produces go through the session
   module and the store, so the log stays one place with one shape.
6. Ask for `POST_NOTIFICATIONS` where the platform requires it, and degrade to
   "monitoring unavailable" rather than running silently without a notification.

## What it must not do

- No alert without a reading that arrived.
- No monitoring with the app closed unless the user turned it on.
- No ECU writes of any kind; this is a read-only watch.
- No second source of truth for alerts: the log in `TablohObdProfiles` is it.

## Why it is not implemented here

The Java side cannot be compiled or run in the environment this branch was built
in (no JDK), so unverified native code would risk the Android build. The session
module, its tests and this contract are the reviewed half; the service is the
remaining work once there is a build environment.
