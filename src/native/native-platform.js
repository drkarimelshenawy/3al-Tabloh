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
    nativeNotifications: false,
    nativeGoogleSignIn: false
  });
  w.TablohNativeApp = true;
  w.TablohPWAInstall = Object.freeze({
    installed: true, available: false, prompt: async () => 'installed'
  });
  const backTarget = () => d.querySelector('.sheet-shade .sheet-close');
  // Capacitor's local asset server is given explicit HTML files for bundled
  // tools; directory URLs may be resolved as an SPA fallback on some WebViews.
  const modulePath = new RegExp('^/(?:cockpit|diagnostics|roadside|trips|transfer|egypt-market|install|privacy|terms)/
  d.addEventListener?.('click', event => {
    const link = event.target?.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button > 0 ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        link.target === '_blank' || link.hasAttribute('download')) return;
    let url;
    try { url = new URL(link.href, w.location.href); } catch { return; }
    if (url.origin !== w.location.origin || !modulePath.test(url.pathname)) return;
    event.preventDefault();
    // Same origin, packaged local page; no permission or external navigation.
    url.pathname += 'index.html';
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
    const close = backTarget();
    if (close) { close.click(); return 'sheet'; }
    const layer = d.querySelector('.notification-layer');
    if (layer) { layer.remove(); return 'overlay'; }
    const bridge = w.Capacitor?.Plugins?.App;
    if (d.querySelector('.onboarding-v05,.access-v05')) {
      void bridge?.minimizeApp?.();
      return 'minimize';
    }
    // The research directory is a bundled app-owned subpage, not a hash route.
    // Keep Android hardware Back within the main app on this page.
    if (/\/(?:egypt-market|cockpit|diagnostics|roadside|trips|transfer|install|privacy|terms)\/(?:index\.html)?$/.test(w.location?.pathname || '')) {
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
          ? exportPattern.exec(name) : null;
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

  w.TablohPlatform = Object.freeze({
    type: 'android-capacitor',
    capabilities,
    supports: name => name === 'nativeFileShare' ? shareAvailable() : Object.hasOwn(capabilities, name) && capabilities[name] === true,
    shareBackup,
    handleBack
  });
  const app = w.Capacitor?.Plugins?.App;
  if (app?.addListener) {
    Promise.resolve(app.addListener('backButton', handleBack))
      .catch(error => console.warn('Android back handler unavailable', error));
  }
})(window, document);
);
  d.addEventListener?.('click', event => {
    const link = event.target?.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button > 0 ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        link.target === '_blank' || link.hasAttribute('download')) return;
    let url;
    try { url = new URL(link.href, w.location.href); } catch { return; }
    if (url.origin !== w.location.origin || !modulePath.test(url.pathname)) return;
    event.preventDefault();
    // Same origin, packaged local page; no permission or external navigation.
    url.pathname += 'index.html';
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
    const close = backTarget();
    if (close) { close.click(); return 'sheet'; }
    const layer = d.querySelector('.notification-layer');
    if (layer) { layer.remove(); return 'overlay'; }
    const bridge = w.Capacitor?.Plugins?.App;
    if (d.querySelector('.onboarding-v05,.access-v05')) {
      void bridge?.minimizeApp?.();
      return 'minimize';
    }
    // The research directory is a bundled app-owned subpage, not a hash route.
    // Keep Android hardware Back within the main app on this page.
    if (/\/(?:egypt-market|cockpit|diagnostics|roadside|trips|transfer|install|privacy|terms)\/(?:index\.html)?$/.test(w.location?.pathname || '')) {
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
          ? exportPattern.exec(name) : null;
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

  w.TablohPlatform = Object.freeze({
    type: 'android-capacitor',
    capabilities,
    supports: name => name === 'nativeFileShare' ? shareAvailable() : Object.hasOwn(capabilities, name) && capabilities[name] === true,
    shareBackup,
    handleBack
  });
  const app = w.Capacitor?.Plugins?.App;
  if (app?.addListener) {
    Promise.resolve(app.addListener('backButton', handleBack))
      .catch(error => console.warn('Android back handler unavailable', error));
  }
})(window, document);
