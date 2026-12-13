'use strict';
/*
 * Native-only boot layer loaded before shared app.js. This file is intentionally
 * absent from the hosted PWA. Capabilities are conservative until a tested
 * Android plugin exists; a web page must never impersonate live car hardware.
 */
(function (w, d) {
  const capabilities = Object.freeze({
    nativeContainer: true,
    localOfflineBundle: true,
    obdRead: false,
    bluetoothClassic: false,
    bluetoothLE: false,
    usbObd: false,
    androidAuto: false,
    nativeNotifications: true, // Supports() still checks whether the native plugin is present.
    nativeGoogleSignIn: true // supports() still checks actual native bridge presence
  });
  w.TablohNativeApp = true;
  w.TablohPWAInstall = Object.freeze({
    installed: true, available: false, prompt: async () => 'installed'
  });
  // Local notifications are genuinely available only when the packaged
  // Capacitor Android plugin is installed; browser Notification is never used.
  const localPlugin = () => w.Capacitor?.Plugins?.LocalNotifications;
  const localReady = () => !!(w.Capacitor?.isNativePlatform?.() &&
    localPlugin()?.checkPermissions && localPlugin()?.requestPermissions &&
    localPlugin()?.schedule && localPlugin()?.cancel && localPlugin()?.getPending);
  function localId(key) {
    let n=2166136261; for(const c of String(key||'')){n^=c.charCodeAt(0);n=Math.imul(n,16777619)}
    return 100000 + (n>>>0)%1900000000;
  }
  // Shared notification categories; native channels are created by TablohAppCore.load().
  const notificationRoute=route=>typeof route==='string'&&(/^#\/(?:home|maintenance|odometer|cars|tools|settings\/(?:drivers|notifications|about|fuel)|module\/cockpit)$/.test(route)||/^#\/cars\/[a-zA-Z0-9._%-]+(?:\?tab=docs)?$/.test(route))?route:'#/home';
  function notificationAppearance(item){
    const route=notificationRoute(item.route);
    const category=route==='#/maintenance'?'maintenance':route==='#/settings/drivers'||route.includes('?tab=docs')?'reminders':item.category==='updates'?'updates':'alerts';
    return {smallIcon:'tabloh_notification_small',largeIcon:'brand_splash_logo',iconColor:'#F49A28',channelId:'tabloh-'+category+'-v1',extra:{route},...(String(item.body||'').length>80?{largeBody:String(item.body).slice(0,350)}:{})};
  }
  const localNotifications = Object.freeze({
    available: localReady,
    id: localId,
    async permission() {
      if(!localReady())return 'unsupported';
      try { return (await localPlugin().checkPermissions()).display||'prompt'; }
      catch { return 'unsupported'; }
    },
    async request() {
      if(!localReady())return 'unsupported';
      try { return (await localPlugin().requestPermissions()).display||'denied'; }
      catch { return 'denied'; }
    },
    async notify(item) {
      if(!localReady())return false;
      try {
        const id=localId('now:'+item.key);
        await localPlugin().schedule({notifications:[{
          id,title:String(item.title||'ع التابلوه').slice(0,120),
          body:String(item.body||'').slice(0,350),
          ...notificationAppearance(item)
        }]});
        return true;
      }catch(error){console.warn('Android local notification failed',error);return false}
    },
    async replaceScheduled(items,oldIds=[]) {
      if(!localReady())return null;
      const old=[...new Set(oldIds)].filter(Number.isSafeInteger).map(id=>({id}));
      try {
        if(old.length)await localPlugin().cancel({notifications:old});
        const safe=items.slice(0,48).filter(item=>item?.when instanceof Date&&
          item.when.getTime()>Date.now()+60000&&item.when.getTime()<Date.now()+366*86400000)
          .map(item=>({id:localId('future:'+item.key),
            title:String(item.title||'ع التابلوه').slice(0,120),
            body:String(item.body||'').slice(0,350),
            schedule:{at:item.when,allowWhileIdle:false},
            ...notificationAppearance(item)}));
        if(safe.length)await localPlugin().schedule({notifications:safe});
        return safe.map(item=>item.id);
      }catch(error){console.warn('Android reminder scheduling failed',error);return null}
    }
  });
  // Clicking a locally delivered notification returns to the appropriate app tab.
  if(localReady()&&localPlugin()?.addListener){
    Promise.resolve(localPlugin().addListener('localNotificationActionPerformed',event=>{
      const route=event?.notification?.extra?.route;
      if(typeof route==='string'&&/^#\/[a-zA-Z0-9/?=&._%-]+$/.test(route)){
        if(/^\/(?:index\.html)?$/.test(w.location.pathname||'/')) w.location.hash=route;
        else w.location.assign('../index.html'+route);
      }
    })).catch(error=>console.warn('Local notification navigation unavailable',error));
  }
  // Native/FCM notification taps, including a cold launch, consume an allow-listed route once.
  const corePlugin=()=>w.Capacitor?.Plugins?.TablohAppCore;
  const refreshFuelPrices=()=>{void w.TablohManagement?.refresh({force:true})};
  const deliverRoute=event=>{
    const route=event?.route;
    if(typeof route!=='string'||route!==notificationRoute(route))return;
    if(route==='#/settings/fuel'){
      refreshFuelPrices();
      if(!/^\/(?:index\.html)?$/.test(w.location.pathname||'/')){w.location.assign('../index.html'+route);return}
    }
    w.location.hash=route;
  };
  const consumeRoute=()=>{try{Promise.resolve(corePlugin()?.consumeNotificationRoute?.()).then(deliverRoute).catch(()=>{})}catch{}};
  if(corePlugin()?.addListener){
    Promise.resolve(corePlugin().addListener('notificationRoute',deliverRoute)).catch(()=>{});
    Promise.resolve(corePlugin().addListener('appcoreFuelPrices',refreshFuelPrices)).catch(()=>{});
  }
  w.addEventListener?.('load',consumeRoute);
  d.addEventListener?.('visibilitychange',()=>{if(d.visibilityState==='visible')consumeRoute()});
  let registeredQueue;
  const queuePlugin=()=>{const cap=w.Capacitor;if(cap?.Plugins?.TablohReminderQueue)return cap.Plugins.TablohReminderQueue;if(cap?.isPluginAvailable?.('TablohReminderQueue')===true&&typeof cap.registerPlugin==='function')return registeredQueue||(registeredQueue=cap.registerPlugin('TablohReminderQueue'));return null};
  const queueReady=()=>!!(w.Capacitor?.isNativePlatform?.()&&queuePlugin()?.replace&&queuePlugin()?.clear&&queuePlugin()?.status);
  const reminderQueue=Object.freeze({
    available:queueReady,
    async replace(items,lang){
      if(!queueReady()||!Array.isArray(items)||items.length>10000)throw Error('background-reminder-capacity-or-unavailable');
      const jobs=items.map(item=>{
        if(!(item.when instanceof Date)||!Number.isFinite(item.when.getTime()))throw Error('invalid-reminder-day');
        const d=item.when,day=String(d.getFullYear()).padStart(4,'0')+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
        return {key:String(item.key),day,kind:item.route==='#/settings/drivers'?'driver':String(item.key).startsWith('maint:')?'maintenance':'document'};
      });
      return queuePlugin().replace({jobs,lang:lang==='en'?'en':'ar'});
    },
    async clear(){if(!queueReady())return null;return queuePlugin().clear()},
    async status(){if(!queueReady())return null;return queuePlugin().status()}
  });
  const backTarget = () => d.querySelector('.sheet-shade .sheet-close');
  // Capacitor's local asset server is given explicit HTML files for bundled
  // tools; directory URLs may be resolved as an SPA fallback on some WebViews.
  const modulePath = new RegExp('^/(?:cockpit|diagnostics|roadside|trips|transfer|egypt-market|install|privacy|terms|design-studio)/$');
  d.addEventListener?.('click', event => {
    const link = event.target?.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button > 0 ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        link.target === '_blank' || link.hasAttribute('download')) return;
    let url;
    try { url = new URL(link.href, w.location.href); } catch { return; }
    if (url.origin !== w.location.origin) return;
    // Header links from standalone pages sometimes target '../#/module'.
    // Resolve them to the actual packaged app shell, not the WebView's
    // directory route (which can render a blank fallback on Android).
    const isModule = modulePath.test(url.pathname);
    const fromModule = /^\/trips\/parking\.html$/.test(w.location.pathname || '') || /^\/(?:cockpit|diagnostics|roadside|trips|transfer|egypt-market|install|privacy|terms|design-studio)\/(?:index\.html)?$/.test(w.location.pathname || '');
    const rootHashLink = fromModule && url.pathname === '/' && /^#\/[a-zA-Z0-9/?=&._%-]+$/.test(url.hash);
    if (!isModule && !rootHashLink) return;
    event.preventDefault();
    if (rootHashLink) url.pathname = '/index.html';
    else url.pathname += 'index.html';
    w.location.assign(url.href);
  }, true);
  // Keep Android Back inside the app. Capacitor's canGoBack also counts
  // navigations to external pages and can accidentally leave the app.
  const homeRoute = '#/home';
  const safeHash = value => typeof value === 'string' && /^#\/[a-zA-Z0-9/?=&._%-]+$/.test(value);
  const routeStack = [safeHash(w.location?.hash) ? w.location.hash : homeRoute];
  let suppressHash = null;
  const recordRoute = () => {
    const route = w.location?.hash;
    if (!safeHash(route)) return;
    if (route === suppressHash) { suppressHash = null; return; }
    suppressHash = null;
    if (route === routeStack[routeStack.length - 1]) return;
    if (routeStack.length > 1 && route === routeStack[routeStack.length - 2]) routeStack.pop();
    else routeStack.push(route);
    if (routeStack.length > 50) routeStack.shift();
  };
  w.addEventListener?.('hashchange', recordRoute);
  const parentRoute = route =>
    route.startsWith('#/settings/') ? '#/settings' :
    route.startsWith('#/cars/') ? '#/cars' : homeRoute;
  const navigateBack = current => {
    const index = routeStack.length - 1;
    const target = routeStack[index] === current && index > 0
      ? routeStack[index - 1] : parentRoute(current);
    if (routeStack[index] === current && index > 0) routeStack.pop();
    suppressHash = target;
    w.location.hash = safeHash(target) ? target : homeRoute;
  };

  function handleBack({ canGoBack = false } = {}) {
    // Preserve in-flight transactions; the shared app sets these while saving.
    if (d.querySelector('[data-busy="1"],[data-saving="1"]')) return 'busy';
    // Drive Mode and AutoHome own their in-document popup stack. Never fall
    // through to the module's root exit while a local layer handled Back.
    const cockpitBack = w.TablohCockpitBack?.handle();
    if (cockpitBack) return cockpitBack;
    // Experimental Integration V3 dialog only; leave every existing Back path unchanged.
    const labClose = d.querySelector('#tabloh-integration-lab[open] header button,#tabloh-integration-nav[open] .precision-action-close');
    if (labClose) { labClose.click(); return 'integration-lab'; }
    const standbyExit = d.querySelector('.tabloh-standby[open] .standby-tap-zone');
    if (standbyExit) { standbyExit.click(); return 'standby'; }
    // Design Studio owns its expanded preview/standby before leaving the page.
    if (/\/design-studio\/(?:index\.html)?$/.test(w.location?.pathname || '')) {
      const studioDialog=d.querySelector('#expanded-preview[open] #close-expanded,#standby-dialog[open] #close-standby');
      if(studioDialog){studioDialog.click();return 'studio-dialog';}
      const studioBack=d.querySelector('#studio-back');
      if(studioBack){studioBack.click();return 'studio-return';}
      w.location.replace('../index.html#/home');return 'subpage';
    }
    const close = backTarget();
    if (close) { close.click(); return 'sheet'; }
    const layer = d.querySelector('.notification-layer');
    if (layer) { layer.remove(); return 'overlay'; }
    // Diagnostics uses an in-document inspection view inside the app module.
    // Close only that visible view; keep the module and its search/history alive.
    const diagnosticsBack = doc => {
      const here = doc?.location;
      if (!/\/diagnostics\/(?:index\.html)?$/.test(here?.pathname || '') || here?.hash !== '#connection') return false;
      const view = doc.getElementById('obd-connection-view');
      const button = doc.getElementById('obd-back-overview');
      if (!view || view.hidden || !button) return false;
      button.click();
      return true;
    };
    if (diagnosticsBack(d)) return 'diagnostics-overview';
    if (w.location?.hash?.split('?')[0] === '#/module/diagnostics') {
      const frame = d.querySelector('.embedded-module-frame');
      if (diagnosticsBack(frame?.contentDocument)) return 'diagnostics-overview';
    }
    const mapBack = d.querySelector('#navigationPanel.tabloh-map-expanded .tabloh-map-back');
    if (mapBack) { mapBack.click(); return 'map-card'; }
    const bridge = w.Capacitor?.Plugins?.App;
    if (d.querySelector('.onboarding-v05,.access-v05')) {
      void bridge?.minimizeApp?.();
      return 'minimize';
    }
    // The research directory is a bundled app-owned subpage, not a hash route.
    // Keep Android hardware Back within the main app on this page.
    if (/\/trips\/parking\.html$/.test(w.location?.pathname || '') || /\/(?:egypt-market|cockpit|diagnostics|roadside|trips|transfer|install|privacy|terms)\/(?:index\.html)?$/.test(w.location?.pathname || '')) {
      w.location.replace('../index.html#/home');
      return 'subpage';
    }
    const route = w.location?.hash || '#/home';
    if (route !== homeRoute) {
      navigateBack(route);
      return 'navigate';
    }
    void bridge?.minimizeApp?.();
    return 'minimize';
  }
  // Capacitor's app cache is private and shareable through its FileProvider.
  // Android WebView blob:// anchor downloads are not a reliable backup export.
  const exportPattern = /^3al-tabloh-(?:backup|encrypted|transfer)-\d{4}-\d{2}-\d{2}-(\d{13})-[a-z0-9]{6,20}\.json$/;
  const obdExportPattern = /^3al-tabloh-obd-(?:report|backup|live)-\d{4}-\d{2}-\d{2}-(\d{13})-[a-z0-9]{6,20}\.(?:pdf|csv|altobd)$/;
  const tripExportPattern = /^3al-tabloh-trip-\d{4}-\d{2}-\d{2}-(\d{13})-[a-z0-9]{6,20}\.csv$/;
  const maxText = 64 * 1024 * 1024;
  const fsPlugin = () => w.Capacitor?.Plugins?.Filesystem;
  const sharePlugin = () => w.Capacitor?.Plugins?.Share;
  const shareAvailable = () => !!(fsPlugin()?.writeFile && fsPlugin()?.deleteFile && sharePlugin()?.share);
  const fileNameAllowed = value =>
    /^3al-tabloh-(?:backup|encrypted|transfer)-[0-9]{4}-[0-9]{2}-[0-9]{2}\.json$/.test(value);
  const removeExport = path => Promise.resolve()
    .then(() => fsPlugin()?.deleteFile?.({ path, directory: 'CACHE' }))
    .catch(() => {});

  async function cleanOldExports() {
    const fs = fsPlugin();
    if (!fs?.readdir || !fs?.deleteFile) return;
    try {
      const result = await fs.readdir({ path: '', directory: 'CACHE' });
      const files = Array.isArray(result.files) ? result.files : [];
      // A cache file can outlive a killed process. Only erase our own exports
      // created more than 15 minutes ago; never touch unrelated cache files.
      const threshold = Date.now() - 15 * 60 * 1000;
      for (const item of files.slice(0, 200)) {
        const name = typeof item === 'string' ? item : item?.name;
        const match = typeof name === 'string'
          ? (exportPattern.exec(name) || obdExportPattern.exec(name) || tripExportPattern.exec(name)) : null;
        if (match && Number(match[1]) < threshold) await removeExport(name);
      }
    } catch (_) {
      // Cleanup must never prevent app startup or interfere with live data.
    }
  }
  // Don't delay the main UI, and don't touch IndexedDB or production PWA data.
  setTimeout(() => { void cleanOldExports(); }, 0);

  async function shareBackup(text, filename) {
    if (!shareAvailable()) throw Error('native-file-share-unavailable');
    if (!fileNameAllowed(filename)) throw Error('native-export-invalid-filename');
    if (typeof text !== 'string' || !text.length || text.length > maxText)
      throw Error('native-export-invalid-size');
    const fs = fsPlugin(), share = sharePlugin();
    if (share.canShare) {
      const availability = await share.canShare();
      if (availability?.value === false) throw Error('native-file-share-unavailable');
    }
    // Exact filename is user-controlled only through a fixed allowlist above.
    // Randomized private cache name avoids overwriting an earlier export.
    const random = Math.random().toString(36).slice(2, 12).padEnd(6, '0');
    const path = filename.replace(/\.json$/, '-' + Date.now() + '-' + random + '.json');
    let written = false, shared = false;
    try {
      const result = await fs.writeFile({
        path, data: text, directory: 'CACHE', encoding: 'utf8'
      });
      written = true;
      if (!result?.uri || !result.uri.startsWith('file://'))
        throw Error('native-export-missing-file-uri');
      if (fs.stat) {
        const info = await fs.stat({ path, directory: 'CACHE' });
        if (!Number.isFinite(info?.size) || info.size < 1)
          throw Error('native-export-empty-file');
      }
      await share.share({
        title: filename,
        files: [result.uri],
        dialogTitle: document.documentElement.lang === 'en'
          ? 'Choose where to save or share this backup'
          : 'اختار مكان حفظ النسخة الاحتياطية أو مشاركتها'
      });
      shared = true;
      // Do not delete immediately: target apps may read asynchronously.
      // Only the private cache contains this temporary copy; never claim
      // the destination saved the file, and clean it after 15 min/next boot.
      setTimeout(() => { void removeExport(path); }, 15 * 60 * 1000);
      return { chooserShown: true };
    } finally {
      if (written && !shared) await removeExport(path);
    }
  }

  // Standalone diagnostics uses the same private CACHE and platform chooser.
  async function sharePrivateFile(data, filename, trip = false) {
    if (!shareAvailable()) throw Error('native-file-share-unavailable');
    const pdf = /^3al-tabloh-obd-report-\d{4}-\d{2}-\d{2}\.pdf$/.test(filename);
    const csv = /^3al-tabloh-obd-report-\d{4}-\d{2}-\d{2}\.csv$/.test(filename);
    const live = /^3al-tabloh-obd-live-\d{4}-\d{2}-\d{2}\.csv$/.test(filename);
    const backup = /^3al-tabloh-obd-backup-\d{4}-\d{2}-\d{2}\.altobd$/.test(filename);
    const tripCsv = trip && /^3al-tabloh-trip-\d{4}-\d{2}-\d{2}\.csv$/.test(filename);
    if ((trip ? !tripCsv : !pdf && !csv && !live && !backup) || typeof data !== 'string' || !data.length || data.length > 8 * 1024 * 1024)
      throw Error('native-export-invalid-file');
    if (pdf && (!data.startsWith('JVBERi0') || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)))
      throw Error('native-export-invalid-pdf');
    if (csv && (data.length > 128 * 1024 || !data.startsWith('\uFEFFsection,field,status,value,unit\r\n') || /\0/.test(data)))
      throw Error('native-export-invalid-csv');
    if (live && (data.length > 128 * 1024 || !data.startsWith('\uFEFFtime_utc,pid,value,unit\r\n') || /\0/.test(data)))
      throw Error('native-export-invalid-live-csv');
    if (tripCsv && (data.length > 16 * 1024 || !data.startsWith('\uFEFFstarted_utc,ended_utc,elapsed_min,recorded_min,recorded_km,estimated_avg_kmh,purpose,custom_category,notes\r\n') || /\0/.test(data)))
      throw Error('native-export-invalid-trip-csv');
    if (backup) {
      let record;try { record = JSON.parse(data); } catch { throw Error('native-export-invalid-backup'); }
      if (record?.format !== '3al-tabloh-encrypted-transfer' || record?.cipher !== 'AES-256-GCM' || typeof record?.ciphertext !== 'string')
        throw Error('native-export-invalid-backup');
    }
    const fs = fsPlugin(), share = sharePlugin();
    if (share.canShare && (await share.canShare())?.value === false) throw Error('native-file-share-unavailable');
    const random = Math.random().toString(36).slice(2, 12).padEnd(6, '0');
    const path = filename.replace(/(\.pdf|\.csv|\.altobd)$/, '-' + Date.now() + '-' + random + '$1');
    let written = false, shared = false;
    try {
      const result = await fs.writeFile({ path, data, directory: 'CACHE', ...((backup || csv || live || tripCsv) ? { encoding: 'utf8' } : {}) });
      written = true;
      if (!result?.uri?.startsWith('file://')) throw Error('native-export-missing-file-uri');
      if (fs.stat && !(Number((await fs.stat({ path, directory: 'CACHE' }))?.size) > 0)) throw Error('native-export-empty-file');
      await share.share({ title: filename, files: [result.uri], dialogTitle: document.documentElement.lang === 'en'
        ? (tripCsv ? 'Save or share this trip summary' : 'Save or share this diagnostic file') : (tripCsv ? 'احفظ ملخص الرحلة أو شاركه' : 'احفظ ملف التشخيص أو شاركه') });
      shared = true;
      setTimeout(() => { void removeExport(path); }, 15 * 60 * 1000);
      return { chooserShown: true };
    } finally {
      if (written && !shared) await removeExport(path);
    }
  }

  const shareObdFile = (data,filename) => sharePrivateFile(data,filename);
  const shareTripFile = (data,filename) => sharePrivateFile(data,filename,true);
  w.TablohPlatform = Object.freeze({
    type: 'android-capacitor',
    capabilities,
    supports: name => name === 'nativeFileShare' ? shareAvailable() : name === 'nativeNotifications' ? localReady() : name === 'nativeGoogleSignIn' ? !!(w.Capacitor?.isNativePlatform?.()&&w.Capacitor?.isPluginAvailable?.('TablohGoogle')&&typeof w.Capacitor?.Plugins?.TablohGoogle?.signIn==='function') : Object.hasOwn(capabilities, name) && capabilities[name] === true,
    localNotifications,
    reminderQueue,
    shareBackup,
    shareObdFile,
    shareTripFile,
    handleBack
  });
  const registryHeartbeat=()=>{try{Promise.resolve(w.Capacitor?.Plugins?.TablohAppCore?.registryHeartbeat?.()).catch(()=>{})}catch{}try{Promise.resolve(w.Capacitor?.Plugins?.TablohAppCore?.managedNotificationHeartbeat?.()).catch(()=>{})}catch{}};
  w.addEventListener?.('online',registryHeartbeat);
  d.addEventListener?.('visibilitychange',()=>{if(d.visibilityState==='visible')registryHeartbeat()});
  setTimeout(registryHeartbeat,1000);
  // Native registry owns write throttling; retry only while the app is visible.
  w.setInterval?.(()=>{if(d.visibilityState==='visible')registryHeartbeat()},300000);
  const app = w.Capacitor?.Plugins?.App;
  if (app?.addListener) {
    Promise.resolve(app.addListener('backButton', handleBack))
      .catch(error => console.warn('Android back handler unavailable', error));
  }
})(window, document);
