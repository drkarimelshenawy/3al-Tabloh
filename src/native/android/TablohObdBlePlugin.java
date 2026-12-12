package com.altabloh.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;

/** Explicit short scan and one-shot Mode 01 reads: Nordic UART and HM-10 UART GATT only. */
// Android Lint cannot infer alias-based Capacitor permissions through async GATT
// callbacks. Every entry path checks permissions; callbacks also recheck; native
// SecurityException failures close the connection without reporting live values.
@SuppressLint("MissingPermission")
@CapacitorPlugin(name="TablohObdBle", permissions={
    @Permission(alias="connect",strings={Manifest.permission.BLUETOOTH_CONNECT}),
    @Permission(alias="scan",strings={Manifest.permission.BLUETOOTH_SCAN}),
    @Permission(alias="location",strings={Manifest.permission.ACCESS_FINE_LOCATION})
})
public class TablohObdBlePlugin extends Plugin {
    private static boolean diagnosticAllowed(String command,boolean confirmed){
        if("04".equals(command))return false; // Clearing is disabled regardless of bridge input.
        return (command!=null&&command.matches("(?:01|06)[0-9A-F]{2}"))||java.util.Arrays.asList("ATDPN","0100","0120","0140","0101","03","07","0A","0600","0900","0902","020200","020500","020C00","020D00").contains(command);
    }

    private static final UUID NORDIC=UUID.fromString("6e400001-b5a3-f393-e0a9-e50e24dcca9e");
    private static final UUID NORDIC_TX=UUID.fromString("6e400002-b5a3-f393-e0a9-e50e24dcca9e");
    private static final UUID NORDIC_RX=UUID.fromString("6e400003-b5a3-f393-e0a9-e50e24dcca9e");
    private static final UUID HM_SERVICE=UUID.fromString("0000ffe0-0000-1000-8000-00805f9b34fb");
    private static final UUID HM_CHAR=UUID.fromString("0000ffe1-0000-1000-8000-00805f9b34fb");
    private static final UUID CCCD=UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private final Object lock=new Object();
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final BlockingQueue<byte[]> inbound=new LinkedBlockingQueue<>(128);
    private final Map<String,BluetoothDevice> found=new HashMap<>();
    private BluetoothLeScanner scanner;
    private ScanCallback scanCallback;
    private PluginCall scanCall;
    private BluetoothGatt gatt;
    private BluetoothGattCharacteristic tx;
    private CountDownLatch ready;
    private volatile boolean readyGood;
    private volatile boolean connected;
    private long generation;

    private BluetoothAdapter adapter(){
        BluetoothManager m=(BluetoothManager)getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return m==null?null:m.getAdapter();
    }
    private boolean allowed(String permission){
        return Build.VERSION.SDK_INT<31||
            ContextCompat.checkSelfPermission(getContext(),permission)==PackageManager.PERMISSION_GRANTED;
    }
    private boolean permissions(){return allowed(Manifest.permission.BLUETOOTH_CONNECT)&&allowed(Manifest.permission.BLUETOOTH_SCAN);}
    // Before Android 12, a Bluetooth LE scan requires runtime fine-location permission.
    // We never obtain device location; the OS permission permits nearby BLE discovery.
    private boolean legacyScanPermission(){
        return Build.VERSION.SDK_INT>=31 ||
            ContextCompat.checkSelfPermission(getContext(),Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED;
    }
    private static boolean validPid(String pid){
        return pid!=null&&(pid.equals("05")||pid.equals("0C")||pid.equals("0D")||
            pid.equals("0F")||pid.equals("11")||pid.equals("2F")||pid.equals("42"));
    }
    private void endScan(){
        if(scanner!=null&&scanCallback!=null){
            try{scanner.stopScan(scanCallback);}catch(SecurityException ignored){}
        }
        scanner=null;scanCallback=null;
    }
    private void closeAll(){
        synchronized(lock){
            generation++;
            endScan();
            if(gatt!=null){try{gatt.disconnect();gatt.close();}catch(SecurityException ignored){} gatt=null;}
            connected=false;readyGood=false;tx=null;inbound.clear();
            if(ready!=null)ready.countDown();
            ready=null;
        }
    }
    @PluginMethod public void connectionStatus(PluginCall call){JSObject out=new JSObject();out.put("connected",connected);call.resolve(out);}
    @PluginMethod public void diagnostic(PluginCall call){
        final String command=call.getString("command");
        if(command==null||!diagnosticAllowed(command,false)){call.reject("diagnostic-command-not-allowed");return;}
        if(!permissions()){call.reject("permission-required");return;}try{worker.execute(()->{try{if(!connected)throw new IOException("not-connected");String raw=exchange(command);JSObject out=new JSObject();out.put("command",command);out.put("raw",raw);call.resolve(out);}catch(Exception e){closeAll();call.reject("diagnostic-read-failed");}});}catch(RejectedExecutionException e){call.reject("plugin-stopped");}
    }
    @PluginMethod
    public void scan(PluginCall call){
        if(!legacyScanPermission()){
            requestPermissionForAlias("location",call,"scanPermission");
            return;
        }
        if(!permissions()){requestPermissionForAliases(new String[]{"connect","scan"},call,"scanPermission");return;}
        BluetoothAdapter bt=adapter();
        if(bt==null||!bt.isEnabled()||bt.getBluetoothLeScanner()==null){
            call.reject("obd-ble-not-enabled");return;
        }
        synchronized(lock){
            closeAll();found.clear();scanCall=call;
            scanner=bt.getBluetoothLeScanner();
            scanCallback=new ScanCallback(){
                @Override public void onScanResult(int callbackType,ScanResult result){
                    BluetoothDevice device=result.getDevice();
                    if(device==null)return;
                    synchronized(lock){if(found.size()<60)found.put(device.getAddress(),device);}
                }
                @Override public void onScanFailed(int code){
                    PluginCall pending;
                    synchronized(lock){pending=scanCall;scanCall=null;endScan();}
                    if(pending!=null)pending.reject("obd-ble-scan-failed");
                }
            };
            try{
                scanner.startScan(null,new ScanSettings.Builder()
                    .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(),scanCallback);
            }catch(SecurityException error){endScan();scanCall=null;call.reject("obd-ble-permission-denied");return;}
        }
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(()->{
            PluginCall pending;
            JSArray devices=new JSArray();
            synchronized(lock){
                pending=scanCall;scanCall=null;endScan();
                if(pending==null)return;
                for(Map.Entry<String,BluetoothDevice> x:found.entrySet()){
                    JSObject row=new JSObject();
                    row.put("id",x.getKey());
                    BluetoothDevice device=x.getValue();
                    String name=null;
                    try{name=device.getName();}catch(SecurityException ignored){}
                    row.put("name",name==null?"BLE device":name);
                    devices.put(row);
                }
            }
            JSObject response=new JSObject();response.put("devices",devices);pending.resolve(response);
        },7500);
    }
    @PermissionCallback private void scanPermission(PluginCall call){
        if(permissions()&&legacyScanPermission())scan(call);else call.reject("obd-ble-permission-denied");
    }
    @PermissionCallback private void connectPermission(PluginCall call){
        if(permissions())connect(call);else call.reject("obd-ble-permission-denied");
    }
    @PluginMethod public void connect(PluginCall call){
        if(!permissions()){requestPermissionForAliases(new String[]{"connect","scan"},call,"connectPermission");return;}
        String address=call.getString("id");
        if(address==null||!address.matches("(?i)(?:[0-9a-f]{2}:){5}[0-9a-f]{2}")){
            call.reject("obd-ble-invalid-device");return;
        }
        final BluetoothDevice device;
        final long ticket;
        synchronized(lock){
            device=found.get(address.toUpperCase(java.util.Locale.ROOT));
            if(device==null){call.reject("obd-ble-scan-and-select-first");return;}
            closeAll();ticket=generation;ready=new CountDownLatch(1);
        }
        try{worker.execute(()->{
            try {
                if(!permissions())throw new IOException("bluetooth-permission-revoked");
                BluetoothGatt candidate=device.connectGatt(getContext(),false,callback,BluetoothDevice.TRANSPORT_LE);
                synchronized(lock){
                    if(ticket!=generation){candidate.close();throw new IOException("cancelled");}
                    gatt=candidate;
                }
                CountDownLatch latch;
                synchronized(lock){latch=ready;}
                if(latch==null||!latch.await(12,TimeUnit.SECONDS)||!readyGood)
                    throw new IOException("ble-uart-not-ready");
                String identity=exchange("ATI").trim();
                if(identity.isEmpty())throw new IOException("ble-no-adapter-id");
                for(String cmd:new String[]{"ATE0","ATL0","ATH0","ATSP0"})exchange(cmd);
                synchronized(lock){if(ticket!=generation)throw new IOException("cancelled");connected=true;}
                JSObject result=new JSObject();
                result.put("connected",true);result.put("transport","ble");
                result.put("adapter",identity.length()>80?identity.substring(0,80):identity);
                call.resolve(result);
            }catch(Exception failure){
                synchronized(lock){if(ticket==generation)closeAll();}
                call.reject("obd-ble-connect-failed");
            }
        });}catch(RejectedExecutionException error){call.reject("obd-ble-stopped");}
    }
    private final BluetoothGattCallback callback=new BluetoothGattCallback(){
        @Override public void onConnectionStateChange(BluetoothGatt g,int status,int state){
            synchronized(lock){if(gatt!=null&&g!=gatt)return;}
            if(status==BluetoothGatt.GATT_SUCCESS&&state==BluetoothProfile.STATE_CONNECTED){
                try{g.discoverServices();}catch(SecurityException error){failReady();}
            }else if(state==BluetoothProfile.STATE_DISCONNECTED||status!=BluetoothGatt.GATT_SUCCESS){
                failReady();
            }
        }
        @Override public void onServicesDiscovered(BluetoothGatt g,int status){
            if(status!=BluetoothGatt.GATT_SUCCESS||!permissions()){failReady();return;}
            BluetoothGattCharacteristic write=null,notify=null;
            BluetoothGattService nordic=g.getService(NORDIC);
            BluetoothGattService hm=g.getService(HM_SERVICE);
            if(nordic!=null){
                write=nordic.getCharacteristic(NORDIC_TX);
                notify=nordic.getCharacteristic(NORDIC_RX);
            }else if(hm!=null){
                write=hm.getCharacteristic(HM_CHAR);
                notify=hm.getCharacteristic(HM_CHAR);
            }
            if(write==null||notify==null){failReady();return;}
            int props=write.getProperties();
            if((props&(BluetoothGattCharacteristic.PROPERTY_WRITE|BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE))==0){
                failReady();return;
            }
            BluetoothGattDescriptor descriptor=notify.getDescriptor(CCCD);
            if(descriptor==null){failReady();return;}
            try{
                if(!g.setCharacteristicNotification(notify,true)){failReady();return;}
                tx=write;
                byte[] value=BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE;
                if(Build.VERSION.SDK_INT>=33){
                    if(g.writeDescriptor(descriptor,value)!=android.bluetooth.BluetoothStatusCodes.SUCCESS)failReady();
                }else{
                    descriptor.setValue(value);
                    if(!g.writeDescriptor(descriptor))failReady();
                }
            }catch(Exception error){failReady();}
        }
        @Override public void onDescriptorWrite(BluetoothGatt g,BluetoothGattDescriptor d,int status){
            if(!CCCD.equals(d.getUuid()))return;
            readyGood=status==BluetoothGatt.GATT_SUCCESS;
            CountDownLatch latch=ready;if(latch!=null)latch.countDown();
        }
        @Override public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c,byte[] value){
            if(value!=null&&value.length>0&&value.length<=512)inbound.offer(value.clone());
        }
        @Override public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c){
            byte[] value=c.getValue();
            if(value!=null&&value.length>0&&value.length<=512)inbound.offer(value.clone());
        }
    };
    private void failReady(){
        connected=false;readyGood=false;
        CountDownLatch latch=ready;if(latch!=null)latch.countDown();
    }
    private String exchange(String command)throws IOException,InterruptedException{
        if(!permissions())throw new IOException("bluetooth-permission-revoked");
        BluetoothGatt link=gatt;BluetoothGattCharacteristic write=tx;
        if(link==null||write==null)throw new IOException("ble-not-ready");
        inbound.clear();
        byte[] commandBytes=(command+"\r").getBytes(StandardCharsets.US_ASCII);
        int mode=(write.getProperties()&BluetoothGattCharacteristic.PROPERTY_WRITE)!=0?
            BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT:BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE;
        try{
            if(Build.VERSION.SDK_INT>=33){
                if(link.writeCharacteristic(write,commandBytes,mode)!=android.bluetooth.BluetoothStatusCodes.SUCCESS)
                    throw new IOException("ble-write-failed");
            }else{
                write.setWriteType(mode);write.setValue(commandBytes);
                if(!link.writeCharacteristic(write))throw new IOException("ble-write-failed");
            }
        }catch(SecurityException error){throw new IOException("ble-permission-denied");}
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        long end=System.nanoTime()+7_000_000_000L;
        while(System.nanoTime()<end&&out.size()<4096){
            byte[] item=inbound.poll(400,TimeUnit.MILLISECONDS);
            if(item==null)continue;
            for(byte b:item){
                int value=b&0xff;
                if(value=='>')return out.toString(StandardCharsets.US_ASCII.name());
                if(value=='\r'||value=='\n'||(value>=32&&value<=126))out.write(value);
                if(out.size()>=4096)break;
            }
        }
        throw new IOException("ble-prompt-timeout");
    }
    @PluginMethod public void readPid(PluginCall call){
        String pid=call.getString("pid");
        if(!validPid(pid)){call.reject("obd-ble-readonly-pid-required");return;}
        if(!permissions()){call.reject("obd-ble-permission-revoked");return;}
        try{worker.execute(()->{
            try {
                if(!connected)throw new IOException("not-connected");
                String raw=exchange("01"+pid);
                JSObject reply=new JSObject();
                reply.put("pid",pid);reply.put("raw",raw);call.resolve(reply);
            }catch(Exception failure){closeAll();call.reject("obd-ble-read-failed");}
        });}catch(RejectedExecutionException error){call.reject("obd-ble-stopped");}
    }
    @PluginMethod public void disconnect(PluginCall call){
        PluginCall pending;
        synchronized(lock){pending=scanCall;scanCall=null;closeAll();}
        if(pending!=null)pending.reject("obd-ble-scan-cancelled");
        call.resolve();
    }
    @Override protected void handleOnPause(){
        PluginCall pending;
        synchronized(lock){pending=scanCall;scanCall=null;closeAll();}
        if(pending!=null)pending.reject("obd-ble-scan-cancelled");
        super.handleOnPause();
    }
    @Override protected void handleOnDestroy(){
        closeAll();worker.shutdownNow();super.handleOnDestroy();
    }
}
