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
    const route = w.location?.hash || '#/home';
    if (route !== '#/home') {
      if (canGoBack) w.history.back();
      else w.location.hash = '#/home';
      return 'navigate';
    }
    void bridge?.minimizeApp?.();
    return 'minimize';
  }
  w.TablohPlatform = Object.freeze({
    type: 'android-capacitor',
    capabilities,
    supports: name => Object.hasOwn(capabilities, name) && capabilities[name] === true,
    handleBack
  });
  const app = w.Capacitor?.Plugins?.App;
  if (app?.addListener) {
    Promise.resolve(app.addListener('backButton', handleBack))
      .catch(error => console.warn('Android back handler unavailable', error));
  }
})(window, document);
