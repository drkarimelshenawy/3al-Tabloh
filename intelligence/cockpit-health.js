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

  const advice = {
    gps: {
      'not-observed': ['ابدأ قراءة الموقع من الإعدادات عند التوقف؛ لا توجد قراءة مؤكدة.', 'While parked, start the location reader if needed; no observation is verified.'],
      limited: ['راجع سماح الموقع الدقيق واتجه لمكان مفتوح عند التوقف.', 'While parked, check precise location permission and try an open area.'],
      stale: ['آخر عينة انتهت صلاحيتها. راجع حالة خدمة الموقع عند التوقف.', 'The last sample expired. Check the location service while parked.'],
      unavailable: ['راجع صلاحية الموقع وخدمة الموقع في إعدادات الجهاز عند التوقف.', 'While parked, check location permission and device location services.'],
      disabled: ['متابعة الموقع متوقفة؛ شغّلها يدويًا عند الحاجة.', 'Location monitoring is stopped; enable it manually when needed.'],
    },
    obd: {
      'not-observed': ['لا توجد حالة اتصال مؤكدة. راجع المحوّل المختار عند التوقف.', 'No adapter connection is verified. Check the selected adapter while parked.'],
      disconnected: ['راجع تغذية المحوّل ووسيلة الاتصال وصلاحياتها عند التوقف.', 'While parked, check adapter power, transport and permissions.'],
      stale: ['لم تصل حالة حديثة من المحوّل؛ لا تستنتج أن المحرك توقف.', 'No recent adapter observation; this does not establish engine shutdown.'],
    },
    internet: {
      offline: ['الجهاز يبلغ عن عدم الاتصال. راجع الشبكة؛ لا تفصل محوّل Wi-Fi تلقائيًا.', 'The device reports offline. Check network settings; do not automatically disconnect a Wi-Fi adapter.'],
      'not-observed': ['اتصال الإنترنت الفعلي غير متحقق؛ وجود شبكة لا يكفي.', 'Internet reachability is unverified; a network connection alone is insufficient.'],
    },
  };
  function guidance(records, en) {
    return records.flatMap(row => {
      const pair = advice[row.channel]?.[row.reason];
      return pair ? [{channel:row.channel, text:pair[en ? 1 : 0]}] : [];
    });
  }

  function collect(clock = Date.now) {
    const observations = Object.create(null);
    let hasSeenObd = false;
    let offline = false;
    let gpsDiagnostic = null, lastGpsPhase = null;
    function set(channel, state, at = clock()) { observations[channel] = { state, at }; }
    return Object.freeze({
      gps(detail = {}) {
        const phase = detail?.phase;
        if (phase === 'tracking' || phase === 'located' || phase === 'approximate' || phase === 'weak') {
          const fix = detail.fix || detail.mapFix;
          if (Number.isSafeInteger(fix?.timestamp) && fix.timestamp >= 0 && fix.timestamp <= clock() + 1000) {
            const precise = (phase === 'located' || phase === 'tracking') && detail.fix === fix &&
              Number.isFinite(fix.accuracy) && fix.accuracy >= 0 && fix.accuracy <= 50 && fix.approximatePermission !== true;
            const previous = observations.gps;
            // A delayed position must not overwrite a newer state or refresh its age.
            if ((!previous || previous.at <= fix.timestamp) && (!gpsDiagnostic || gpsDiagnostic.at <= fix.timestamp)) {
              set('gps', precise ? 'ready' : 'limited', fix.timestamp);
              gpsDiagnostic = { at:fix.timestamp, accuracy: Number.isFinite(fix.accuracy) && fix.accuracy >= 0 ? fix.accuracy : null, approximate: phase === 'approximate' || fix.approximatePermission === true };
              lastGpsPhase = phase;
            }
          }
        } else if (phase === 'stopped') { set('gps', 'disabled'); gpsDiagnostic=null; lastGpsPhase=phase; }
        else if (['unavailable', 'denied', 'unsupported', 'error', 'error-active'].includes(phase)) { set('gps', 'unavailable'); gpsDiagnostic=null; lastGpsPhase=phase; }
        else if (['request', 'waiting', 'recovering'].includes(phase)) { delete observations.gps; gpsDiagnostic=null; lastGpsPhase=phase; }
      },
      obd(detail) {
        if (detail?.connected === true) { hasSeenObd = true; set('obd', 'connected'); }
        else if (detail?.connected === false && hasSeenObd) set('obd', 'disconnected');
      },
      network(isOnline) { offline = isOnline === false; },
      reset() { for (const source of sources) delete observations[source]; hasSeenObd = false; offline = false; gpsDiagnostic=null; lastGpsPhase=null; },
      gpsDiagnostics() {
        const now=clock();
        const fresh=gpsDiagnostic && now-gpsDiagnostic.at<=age.gps && gpsDiagnostic.at<=now+1000;
        return Object.freeze({
          phase:lastGpsPhase,
          accuracyM:fresh ? gpsDiagnostic.accuracy : null,
          ageMs:fresh ? Math.max(0,now-gpsDiagnostic.at) : null,
          approximate:fresh ? gpsDiagnostic.approximate : null,
          stale:!!gpsDiagnostic&&!fresh,
        });
      },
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
      const diagnostic = readings.gpsDiagnostics();
      // Age is an observation at render time, not a continuously updating stopwatch.
      const fingerprint = JSON.stringify([en, rows, diagnostic.phase, diagnostic.accuracyM, diagnostic.approximate, diagnostic.stale]);
      if (rendered !== fingerprint) {
        const elements = rows.flatMap(row => {
          const name = doc.createElement('dt');
          name.textContent = labels[row.channel][en];
          const value = doc.createElement('dd');
          value.textContent = (labels[row.reason] || labels.unknown)[en];
          return [name, value];
        });
        const add = (label, value) => {
          const dt=doc.createElement('dt'), dd=doc.createElement('dd');
          dt.textContent=label; dd.textContent=value; elements.push(dt,dd);
        };
        const unknown=en?'Not verified':'لم يتم التحقق';
        const nf=new Intl.NumberFormat(en?'en':'ar-EG',{maximumFractionDigits:1});
        add(en?'GPS accuracy':'دقة GPS',diagnostic.accuracyM===null?unknown:nf.format(diagnostic.accuracyM)+(en?' m':' متر'));
        add(en?'Age when displayed':'عمر القراءة وقت العرض',diagnostic.ageMs===null?unknown:nf.format(diagnostic.ageMs/1000)+(en?' s':' ثانية'));
        add(en?'Approximate location':'الموقع التقريبي',diagnostic.approximate===null?unknown:diagnostic.approximate?(en?'Reported':'تم الإبلاغ عنه'):(en?'Not reported':'لم يتم الإبلاغ عنه'));
        for (const item of guidance(rows, en)) add(en?'Suggested check':'فحص مقترح',item.text);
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

  return Object.freeze({ collect, mount, guidance });
});
