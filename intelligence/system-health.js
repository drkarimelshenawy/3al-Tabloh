/* Phase 08: read-only health evaluator. Adapters own collection and scheduling. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TablohSystemHealth = api;
})(globalThis, function () {
  'use strict';
  const channels = Object.freeze({
    gps: Object.freeze({ ttl: 15000, values: Object.freeze({ ready: 'ok', limited: 'degraded', unavailable: 'degraded', disabled: 'disabled' }) }),
    obd: Object.freeze({ ttl: 15000, values: Object.freeze({ connected: 'ok', disconnected: 'degraded', unsupported: 'unsupported', disabled: 'disabled' }) }),
    bluetooth: Object.freeze({ ttl: 15000, values: Object.freeze({ connected: 'ok', disconnected: 'degraded', unsupported: 'unsupported', disabled: 'disabled' }) }),
    internet: Object.freeze({ ttl: 30000, values: Object.freeze({ online: 'ok', offline: 'degraded' }) }),
    storage: Object.freeze({ ttl: 120000, values: Object.freeze({ sufficient: 'ok', low: 'degraded', exhausted: 'attention' }) }),
    power: Object.freeze({ ttl: 120000, values: Object.freeze({ normal: 'ok', low: 'degraded', thermal: 'attention' }) }),
    permissions: Object.freeze({ ttl: 120000, values: Object.freeze({ granted: 'ok', limited: 'degraded', denied: 'attention' }) }),
  });

  function assess(input = {}, now = Date.now()) {
    if (!Number.isSafeInteger(now) || now < 0) throw new TypeError('invalid-clock');
    const records = Object.entries(channels).map(([channel, { ttl, values }]) => {
      const sample = input && Object.hasOwn(input, channel) ? input[channel] : null;
      const code = sample?.state;
      let state = 'unknown';
      let reason = 'not-observed';
      if (sample) {
        if (!Number.isSafeInteger(sample.at) || sample.at < 0 || sample.at > now + 1000) {
          reason = 'invalid-timestamp';
        } else if (now - sample.at > ttl) {
          reason = 'stale';
        } else if (typeof code !== 'string' || !Object.hasOwn(values, code)) {
          reason = 'invalid-state';
        } else {
          state = values[code];
          reason = code;
        }
      }
      return Object.freeze({ channel, state, reason });
    });
    const active = records.filter(({ state }) => !['disabled', 'unsupported'].includes(state));
    const overall = active.some(({ state }) => state === 'attention') ? 'attention'
      : active.some(({ state }) => state === 'degraded') ? 'degraded'
      : !active.length || active.some(({ state }) => state === 'unknown') ? 'unknown' : 'ok';
    return Object.freeze({ overall, records: Object.freeze(records) });
  }

  return Object.freeze({ assess });
});
