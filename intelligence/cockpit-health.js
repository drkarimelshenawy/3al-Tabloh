/* Foreground-only consumer of existing cockpit observations. No probe or extra sensor watch. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./system-health.js'));
  else factory(root.TablohSystemHealth).mount(root);
})(globalThis, function (policy) {
  'use strict';
  const sources = ['gps', 'obd', 'internet'];
  const age = { gps: 15000, obd: 15000 };
  const labels = {
    gps: ['إشارة الموقع (GPS)', 'Location signal (GPS)'],
    obd: ['اتصال محوّل OBD', 'OBD adapter connection'],
    internet: ['اتصال الشبكة', 'Network connection'],
    ready: ['قراءة حديثة', 'Recent location fix'],
    limited: ['دقة محدودة', 'Limited accuracy'],
    unavailable: ['غير متاح على هذه الشاشة', 'Unavailable on this screen'],
    disabled: ['متابعة الموقع متوقفة', 'Location watcher stopped'],
    connected: ['المحوّل متصل', 'Adapter connected'],
    disconnected: ['انقطع اتصال المحوّل', 'Adapter disconnected'],
    offline: ['الجهاز غير متصل بالشبكة', 'Device offline'],
    stale: ['آخر قراءة قديمة', 'Last observation is stale'],
    unknown: ['لم يتم التحقق', 'Not verified'],
  };

  function collect(clock = Date.now) {
    const observations = Object.create(null);
    let hasSeenObd = false;
    let offline = false;
    function set(channel, state, at = clock()) { observations[channel] = { state, at }; }
    return Object.freeze({
      gps(detail = {}) {
        const phase = detail?.phase;
        if (phase === 'tracking' || phase === 'located' || phase === 'approximate' || phase === 'weak') {
          const fix = detail.fix || detail.mapFix;
          if (Number.isSafeInteger(fix?.timestamp) && fix.timestamp >= 0 && fix.timestamp <= clock() + 1000) {
            const precise = (phase === 'located' || phase === 'tracking') && detail.fix === fix &&
              Number.isFinite(fix.accuracy) && fix.accuracy >= 0 && fix.accuracy <= 50;
            const previous = observations.gps;
            // A delayed position must not overwrite a newer state or refresh its age.
            if (!previous || previous.at <= fix.timestamp) set('gps', precise ? 'ready' : 'limited', fix.timestamp);
          }
        } else if (phase === 'stopped') set('gps', 'disabled');
        else if (['unavailable', 'denied', 'unsupported', 'error', 'error-active'].includes(phase)) set('gps', 'unavailable');
        else if (['request', 'waiting', 'recovering'].includes(phase)) delete observations.gps;
      },
      obd(detail) {
        if (detail?.connected === true) { hasSeenObd = true; set('obd', 'connected'); }
        else if (detail?.connected === false && hasSeenObd) set('obd', 'disconnected');
      },
      network(isOnline) { offline = isOnline === false; },
      reset() { for (const source of sources) delete observations[source]; hasSeenObd = false; offline = false; },
      read() {
        const now = clock();
        const current = { ...observations };
        // navigator.onLine can report false for offline but true does not prove Internet reachability.
        if (offline) current.internet = { state: 'offline', at: now };
        const records = policy.assess(current, now).records.filter(({ channel }) => sources.includes(channel));
        return Object.freeze(records);
      },
      millisecondsUntilStale() {
        const now = clock();
        const delays = Object.keys(age).flatMap(channel => observations[channel] ?
          [observations[channel].at + age[channel] - now + 1] : []).filter(delay => delay > 0);
        return delays.length ? Math.min(...delays) : null;
      },
    });
  }

  function mount(win) {
    const doc = win.document;
    const panel = doc?.getElementById('phase08-system-health');
    if (!panel || !policy) return;
    const list = panel.querySelector('dl');
    if (!list) return;
    const readings = collect();
    let timer = null;
    let rendered = '';
    function draw() {
      if (timer !== null) win.clearTimeout(timer);
      timer = null;
      if (!panel.open || doc.hidden) return;
      const en = doc.documentElement.lang === 'en' ? 1 : 0;
      const rows = readings.read();
      const fingerprint = JSON.stringify([en, rows]);
      if (rendered !== fingerprint) {
        const elements = rows.flatMap(row => {
          const name = doc.createElement('dt');
          name.textContent = labels[row.channel][en];
          const value = doc.createElement('dd');
          value.textContent = (labels[row.reason] || labels.unknown)[en];
          return [name, value];
        });
        list.replaceChildren(...elements);
        rendered = fingerprint;
      }
      const next = readings.millisecondsUntilStale();
      if (next !== null) timer = win.setTimeout(draw, next);
    }
    const offline = () => { readings.network(win.navigator?.onLine); draw(); };
    const on = (type, action) => win.addEventListener(type, ev => {
      if (doc.hidden) return;
      action(ev.detail);
      draw();
    });
    on('tabloh-gps-fix', readings.gps);
    on('tabloh-obd-readings', readings.obd);
    win.addEventListener('offline', offline);
    win.addEventListener('online', offline);
    const reset = () => { readings.reset(); list.replaceChildren(); rendered = ''; draw(); };
    win.addEventListener('pagehide', reset);
    win.addEventListener('pageshow', offline);
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) reset(); else offline(); });
    panel.addEventListener('toggle', offline);
    offline();
  }

  return Object.freeze({ collect, mount });
});
