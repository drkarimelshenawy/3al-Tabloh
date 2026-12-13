/* Phase 08: explicit, side-effect-free support preview from the current System Health vocabulary. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TablohSupportReport = api;
})(globalThis, function () {
  'use strict';
  // Fixed layouts: neither the report nor its metadata ever copies input strings.
  const config = Object.freeze({
    gps: Object.freeze({
      name: ['الموقع (GPS)', 'Location (GPS)'],
      ready: ['ok', 'قراءة حديثة', 'Recent fix'],
      limited: ['degraded', 'دقة محدودة', 'Limited accuracy'],
      unavailable: ['degraded', 'غير متاح في الشاشة الحالية', 'Unavailable on this screen'],
      disabled: ['disabled', 'مراقبة الموقع متوقفة', 'Location watcher stopped'],
    }),
    obd: Object.freeze({
      name: ['اتصال محوّل OBD', 'OBD adapter connection'],
      connected: ['ok', 'المحوّل متصل', 'Adapter connected'],
      disconnected: ['degraded', 'انقطع اتصال المحوّل', 'Adapter disconnected'],
    }),
    internet: Object.freeze({
      name: ['حالة اتصال الجهاز', 'Device network status'],
      // Browser online does not prove an Internet connection.
      offline: ['degraded', 'الجهاز غير متصل بالشبكة', 'Device offline'],
    }),
  });
  const unverified = ['لم يتم التحقق', 'Not verified'];
  const stale = ['المعلومة قديمة', 'Observation is stale'];

  function prepare(records, lang = 'ar') {
    const column = lang === 'en' ? 1 : 0;
    const locale = column ? 'en' : 'ar';
    if (!Array.isArray(records) || records.length > 32) {
      return Object.freeze({ status: 'unavailable', reason: 'invalid-snapshot', locale, text: null });
    }
    const by = new Map();
    for (const row of records) {
      const channel = row?.channel;
      if (typeof channel !== 'string' || !Object.hasOwn(config, channel)) continue;
      // Conflicting/duplicate readings cannot pass as valid evidence either way.
      by.set(channel, by.has(channel) ? null : row);
    }
    let available = 0;
    const lines = Object.entries(config).map(([channel, fields]) => {
      const row = by.get(channel);
      const reported = typeof row?.reason === 'string' && row.reason !== 'name' && Object.hasOwn(fields, row.reason) ? fields[row.reason] : null;
      let state = unverified[column];
      if (reported && reported[0] === row.state) {
        available++;
        state = reported[column + 1];
      } else if (row?.state === 'unknown' && row.reason === 'stale') {
        state = stale[column];
      }
      return fields.name[column] + ': ' + state;
    });
    if (!available) {
      return Object.freeze({ status: 'unavailable', reason: 'no-current-observations', locale, text: null });
    }
    const total = lines.length;
    const text = [
      column ? 'Tabloh — System Health support preview' : 'عَ التابلوه — معاينة ملخص حالة النظام للدعم',
      column ? 'Screen diagnostics only; not a vehicle diagnosis or an Internet speed test.' : 'حالة الشاشة فقط؛ ليست تشخيصًا للمركبة أو اختبارًا للإنترنت.',
      ...lines,
    ].join('\n');
    return Object.freeze({ status: 'ready', coverage: available === total ? 'all-observed' : 'partial', observed: available, total, locale, text });
  }

  return Object.freeze({ prepare });
});
