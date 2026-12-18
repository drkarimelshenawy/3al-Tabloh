/* One Back action dismisses one cockpit layer without resetting a live route. */
(function (root, doc) {
 'use strict';
 const dialogSelector = 'dialog[open]';
 const panelSelector = '#cockpit > details[open]';
 const openingOrder = new WeakMap();
 let openedSequence = 0;
 const markOpened = layer => openingOrder.set(layer, ++openedSequence);
 const supportedMode = () => ['drive', 'autohome'].includes(doc.body?.dataset.runtime);
 const observer = new MutationObserver(records => {
  for (const {target, oldValue} of records) {
   if (!target.matches('dialog, #cockpit > details')) continue;
   if (oldValue === null && target.open) markOpened(target);
   else if (!target.open) openingOrder.delete(target);
  }
 });
 observer.observe(doc.documentElement, {subtree: true, attributes: true, attributeFilter: ['open'], attributeOldValue: true});
 doc.addEventListener('beforetoggle', event => {
  if (event.newState === 'open' && event.target.hasAttribute?.('popover')) markOpened(event.target);
 }, true);

 function ordered(layers) {
  return layers.slice().reverse().sort((a, b) => (openingOrder.get(b) || 0) - (openingOrder.get(a) || 0));
 }
 function dismissDialog(dialog) {
  // Reuse each dialog's cancel semantics (e.g. first-run guide and lab cleanup).
  if (typeof dialog.requestClose === 'function') dialog.requestClose();
  else if (dialog.dispatchEvent(new Event('cancel', {cancelable: true}))) dialog.close();
 }
 function popovers() {
  try { return [...doc.querySelectorAll(':popover-open')]; }
  catch { return []; }
 }
 function matchingModals(dialogs) {
  try { return dialogs.filter(dialog => dialog.matches(':modal')); }
  catch { return dialogs; }
 }
 function handle() {
  if (!supportedMode()) return null;
  if (doc.querySelector('[data-busy="1"],[data-saving="1"]')) return 'busy';
  const dialogs = [...doc.querySelectorAll(dialogSelector)];
  const modals = matchingModals(dialogs);
  // Modal dialogs sit above ordinary panels. A popover opened inside the top
  // dialog belongs to that dialog, and must get the first Back.
  const modal = ordered(modals)[0];
  const allPopovers = popovers();
  const popover = ordered(modal ? allPopovers.filter(node => modal.contains(node)) : allPopovers)[0];
  if (popover?.hidePopover) { popover.hidePopover(); return 'cockpit-popover'; }
  const voice = (modal || doc).querySelector('[data-nav-voice-toggle][aria-expanded="true"]');
  if (voice) { voice.click(); return 'cockpit-navigation-audio'; }
  const dialog = modal || ordered(dialogs)[0];
  if (dialog) {
   dismissDialog(dialog);
   return 'cockpit-dialog';
  }
  const homePreview = doc.querySelector?.('#tablohProHomePreview:not([hidden]) [data-pro-home-cancel]');
  if (homePreview) { homePreview.click(); return 'autohome-layout-preview'; }
  const quick = doc.querySelector('#tablohQuickNav:not([hidden]) header button:last-child');
  if (quick) { quick.click(); return 'cockpit-quick-navigation'; }
  // Vehicle choices are an anchored DOM popup, not a <dialog> or details.
  if (doc.querySelector('#portraitTripVehicles:not([hidden])')) {
   const vehicle = doc.querySelector('.portrait-vehicle-pick[aria-expanded="true"]:not(:disabled)');
   if (vehicle) { vehicle.click(); return 'cockpit-vehicle-picker'; }
  }
  const parked = doc.querySelector('#parked-video-panel:not([hidden]) .parked-video-actions button:last-child');
  const panel = ordered([...doc.querySelectorAll(panelSelector)])[0];
  if (!panel && parked) { parked.click(); return 'cockpit-parked-video'; }
  if (!panel) return root.TablohThemeBoard?.close?.()?'theme-board':null;
  const options = panel.querySelector('.tabloh-map-destination[aria-expanded="true"]');
  if (panel.classList.contains('tabloh-map-expanded') && panel.classList.contains('tabloh-map-show-options') && options) {
   options.click();
   return 'cockpit-map-picker';
  }
  if (panel.classList.contains('tabloh-map-expanded') || panel.classList.contains('tabloh-map-consent-only')) {
   const collapse = panel.querySelector('.tabloh-map-back');
   if (collapse) { collapse.click(); return 'map-card'; }
  }
  const settings = root.TablohCockpitSettings;
  if ((panel.id === 'driveLauncherPanel' || settings?.owns?.(panel)) && settings?.back?.()) return 'cockpit-settings-level';
  // Invoke the existing close action so menu focus and toggle observers stay
  // consistent with the on-screen X; never call Stop Guidance or end a trip.
  const close = panel.querySelector(':scope > .runtime-menu-header > .runtime-close');
  if (close) close.click();
  else panel.open = false;
  return 'cockpit-panel';
 }

 root.TablohCockpitBack = Object.freeze({handle});
 doc.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || !handle()) return;
  event.preventDefault();
  event.stopImmediatePropagation();
 }, true);
})(window, document);
