'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('Android project is reproducibly injected with Classic BLE USB drivers',()=>{
 const installer=read('scripts/inject-obd-wifi-native.cjs');
 for(const symbol of ['TablohObdSerialPlugin','TablohObdBlePlugin','registerPlugin(','BLUETOOTH_CONNECT','BLUETOOTH_SCAN','ACCESS_FINE_LOCATION','android.hardware.usb.host',"com.github.mik3y:usb-serial-for-android:3.11.0"]){
  assert.ok(installer.includes(symbol),symbol);
 }
 assert.match(read('.github/workflows/android-capacitor-debug.yml'),/feat\/v4-mocar-obd-all-transport-20261122/);
});
test('Classic is bonded only; USB uses supported drivers and user-confirmed OS permission',()=>{
 const java=read('src/native/android/TablohObdSerialPlugin.java');
 for(const s of ['getBondedDevices','createRfcommSocketToServiceRecord','UsbSerialProber.getDefaultProber()','manager.hasPermission','requestPermission','usb-device-open-failed','driver.getPorts()','handleOnPause','FLAG_MUTABLE'])
  assert.ok(java.includes(s),s);
 assert.doesNotMatch(java,/"04"\s*\+\s*pid|ATCF|ATSH|sendBroadcast|SharedPreferences|ACTION_CALL/);
 assert.match(java,/validPid\(pid\)/);
});
test('BLE discovery is explicit, bounded, Nordic UART and HM-10 notifications are supported',()=>{
 const java=read('src/native/android/TablohObdBlePlugin.java');
 for(const s of ['postDelayed','7500','startScan','stopScan','getService(NORDIC)','getService(HM_SERVICE)','setCharacteristicNotification','ENABLE_NOTIFICATION_VALUE','writeDescriptor','BluetoothGattCallback','latch.await(12','inbound.poll(400','closeAll()'])
  assert.ok(java.includes(s),s);
 assert.match(java,/validPid\(pid\)/);
 assert.doesNotMatch(java,/SharedPreferences|Firebase|WebSocket|HttpURLConnection|LocationManager|DtcClear/);
});
