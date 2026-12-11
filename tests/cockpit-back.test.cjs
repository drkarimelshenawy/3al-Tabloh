'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const backSource = fs.readFileSync(path.join(__dirname, '../cockpit/cockpit-back.js'), 'utf8');
const nativeSource = fs.readFileSync(path.join(__dirname, '../src/native/native-platform.js'), 'utf8');

function fixture() {
 const counts = {exit: 0, collapse: 0, hidePicker: 0, dialogCancel: 0, hidePopover: 0};
 const dialogs = [], popovers = [], events = {};
 let panel = null, busy = false, registered, mutations, settingsLevel = false, vehiclePicker = false;
 const win = {
  location: {pathname: '/cockpit/index.html', replace(href) { counts.exit++; assert.equal(href, '../index.html#/home'); }},
  Capacitor: {Plugins: {App: {addListener(name, fn) {assert.equal(name, 'backButton');registered = fn;}}}},
  TablohCockpitSettings: {owns: panel => panel.id === 'gpsPanel', back() {if (!settingsLevel) return false; settingsLevel = false; return true;}}
 };
 const doc = {
  body: {dataset: {runtime: 'drive'}}, documentElement: {},
  querySelector(selector) {
   if (selector.includes('data-busy')) return busy ? {} : null;
   if (selector.includes('portraitTripVehicles')) return vehiclePicker ? {} : null;
   if (selector.includes('portrait-vehicle-pick')) return vehiclePicker ? {click(){vehiclePicker = false;}} : null;
   return null;
  },
  querySelectorAll(selector) {
   if (selector === 'dialog[open]') return dialogs.filter(d => d.open);
   if (selector === ':popover-open') return popovers.filter(p => p.open);
   if (selector === '#cockpit > details[open]') return panel?.open ? [panel] : [];
   return [];
  },
  addEventListener(name, callback) {events[name] = callback;}
 };
 const sandbox = {window: win, document: doc, console, Event, setTimeout: () => 0,
  MutationObserver: class {constructor(fn) {mutations = fn;} observe() {}}};
 vm.runInNewContext(nativeSource, sandbox);
 vm.runInNewContext(backSource, sandbox);
 return {
  counts, escape: events.keydown, setBusy(value) {busy = value;}, setLevel(value) {settingsLevel = value;},
  openVehicles() {vehiclePicker = true;},
  press: () => registered({canGoBack: true}),
  createDialog(modal = true) {
   const dialog = {open: false, querySelector(){return null;}, matches: selector => selector === ':modal' ? modal : true,
    contains: node => node.parent === dialog,
    dispatchEvent(event) {assert.equal(event.type, 'cancel');counts.dialogCancel++;return true;},
    close() {dialog.open = false;}};
   dialogs.push(dialog);
   return dialog;
  },
  openDialog(dialog) {dialog.open = true; mutations([{target: dialog, oldValue: null}]);},
  openPopover(parent) {
   const menu = {parent, open: true, hasAttribute: name => name === 'popover',
    hidePopover() {counts.hidePopover++;menu.open = false;}};
   popovers.push(menu);
   events.beforetoggle({newState: 'open', target: menu});
   return menu;
  },
  openPanel(id, ...classes) {
   const style = new Set(classes);
   panel = {id, open: true, classList: {contains: name => style.has(name)}, matches: () => true,
    querySelector(selector) {
     if (selector.includes('tabloh-map-destination') && style.has('tabloh-map-show-options')) return {click(){style.delete('tabloh-map-show-options');counts.hidePicker++;}};
     if (selector.includes('tabloh-map-back')) return {click(){panel.open = false;counts.collapse++;}};
     if (selector.includes('runtime-close')) return {click(){panel.open = false;}};
     return null;
    }};
   mutations([{target: panel, oldValue: null}]);
   return panel;
  }
 };
}
test('Android Back closes the top modal and nested popover before settings navigation and never exits early', () => {
 const f = fixture();
 const settings = f.openPanel('driveLauncherPanel'); f.setLevel(true);
 const inner = f.createDialog(), outer = f.createDialog(); // Reverse DOM order on purpose.
 f.openDialog(outer); f.openDialog(inner);
 const menu = f.openPopover(inner);
 assert.equal(f.press(), 'cockpit-popover');assert.equal(menu.open, false);
 assert.equal(f.press(), 'cockpit-dialog');assert.equal(inner.open, false);assert.equal(outer.open, true);
 assert.equal(f.press(), 'cockpit-dialog');assert.equal(outer.open, false);assert.equal(f.counts.dialogCancel, 2);
 assert.equal(f.press(), 'cockpit-settings-level');assert.equal(settings.open, true);
 assert.equal(f.press(), 'cockpit-panel');assert.equal(settings.open, false);assert.equal(f.counts.exit, 0);
 assert.equal(f.press(), 'subpage');assert.equal(f.counts.exit, 1);
});
test('Back dismisses the destination picker first, then calls map collapse instead of exiting', () => {
 const f = fixture();
 const map = f.openPanel('navigationPanel', 'tabloh-map-expanded', 'tabloh-map-show-options');
 assert.equal(f.press(), 'cockpit-map-picker');assert.equal(map.open, true);assert.equal(f.counts.hidePicker, 1);
 assert.equal(f.press(), 'map-card');assert.equal(map.open, false);assert.equal(f.counts.collapse, 1);
 assert.equal(f.counts.exit, 0);
});
test('Back protects saving, and Escape consumes the same one-layer close', () => {
 const f = fixture();const gps = f.openPanel('gpsPanel');
 f.setBusy(true);assert.equal(f.press(), 'busy');assert.equal(gps.open, true);
 f.setBusy(false);
 let stopped = false, prevented = false;
 f.escape({key: 'Escape', preventDefault(){prevented = true;}, stopImmediatePropagation(){stopped = true;}});
 assert.equal(gps.open, false);assert.equal(prevented, true);assert.equal(stopped, true);assert.equal(f.counts.exit, 0);
});

test('Back dismisses the vehicle picker before navigation, and settings can own a nested GPS details panel', () => {
 const f = fixture();
 const gps = f.openPanel('gpsPanel'); f.setLevel(true); f.openVehicles();
 assert.equal(f.press(), 'cockpit-vehicle-picker');assert.equal(gps.open, true);
 assert.equal(f.press(), 'cockpit-settings-level');assert.equal(gps.open, true);
 assert.equal(f.press(), 'cockpit-panel');assert.equal(gps.open, false);assert.equal(f.counts.exit, 0);
});