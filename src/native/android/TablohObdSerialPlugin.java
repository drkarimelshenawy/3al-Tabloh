package com.altabloh.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.hoho.android.usbserial.driver.UsbSerialDriver;
import com.hoho.android.usbserial.driver.UsbSerialPort;
import com.hoho.android.usbserial.driver.UsbSerialProber;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

// Permission access is guarded in listDevices/connect by btAllowed and rechecked
// on the worker; lifecycle closes are fail-closed. Lint cannot infer those guards.
@SuppressLint("MissingPermission")
@CapacitorPlugin(name="TablohObdSerial", permissions={
    @Permission(alias="connect", strings={Manifest.permission.BLUETOOTH_CONNECT})
})
public class TablohObdSerialPlugin extends Plugin {
    private static boolean diagnosticAllowed(String command,boolean confirmed){
        if("04".equals(command))return false; // Clearing is disabled regardless of bridge input.
        return (command!=null&&command.matches("(?:01|06)[0-9A-F]{2}"))||java.util.Arrays.asList("ATDPN","0100","0120","0140","0101","03","07","0A","0600","0900","0902","020200","020500","020C00","020D00").contains(command);
    }

    private static final UUID SPP=UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private static final String USB_PERMISSION="com.altabloh.app.USB_OBD_PERMISSION";
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Object guard=new Object();
    private BluetoothSocket bluetooth;
    private BluetoothSocket openingBluetooth;
    private UsbSerialPort port;
    private UsbDeviceConnection usbConnection;
    private PluginCall pendingUsb;
    private BroadcastReceiver receiver;
    private long generation=0;

    private static boolean validPid(String pid) {
        return pid!=null && (pid.equals("05")||pid.equals("0C")||pid.equals("0D")||
            pid.equals("0F")||pid.equals("11")||pid.equals("2F")||pid.equals("42"));
    }
    private boolean btAllowed() {
        return Build.VERSION.SDK_INT<31 ||
            ContextCompat.checkSelfPermission(getContext(),Manifest.permission.BLUETOOTH_CONNECT)==PackageManager.PERMISSION_GRANTED;
    }
    private BluetoothAdapter bluetoothAdapter() {
        BluetoothManager manager=(BluetoothManager)getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return manager==null?null:manager.getAdapter();
    }
    private UsbManager usbManager() {
        return (UsbManager)getContext().getSystemService(Context.USB_SERVICE);
    }
    private void closeCurrent() {
        generation++;
        if(openingBluetooth!=null){try{openingBluetooth.close();}catch(IOException ignored){} openingBluetooth=null;}
        if(bluetooth!=null){try{bluetooth.close();}catch(IOException ignored){} bluetooth=null;}
        if(port!=null){try{port.close();}catch(IOException ignored){} port=null;}
        if(usbConnection!=null){usbConnection.close();usbConnection=null;}
    }
    private void disconnectAll() {
        synchronized(guard){closeCurrent();}
    }

    @PluginMethod public void connectionStatus(PluginCall call){JSObject out=new JSObject();synchronized(guard){out.put("connected",bluetooth!=null||port!=null||openingBluetooth!=null);}call.resolve(out);}
    @PluginMethod public void diagnostic(PluginCall call){
        final String command=call.getString("command");
        if(command==null||!diagnosticAllowed(command,false)){call.reject("diagnostic-command-not-allowed");return;}
        try{worker.execute(()->{try{String raw;synchronized(guard){if(bluetooth!=null){if(!btAllowed())throw new IOException("permission-revoked");raw=exchangeBluetooth(bluetooth,command);}else if(port!=null)raw=exchangeUsb(port,command);else throw new IOException("not-connected");}JSObject out=new JSObject();out.put("command",command);out.put("raw",raw);call.resolve(out);}catch(Exception e){disconnectAll();call.reject("diagnostic-read-failed");}});}catch(RejectedExecutionException e){call.reject("plugin-stopped");}
    }
    @PluginMethod
    public void listDevices(PluginCall call) {
        String kind=call.getString("transport");
        if(!"classic".equals(kind)&&!"usb".equals(kind)){call.reject("obd-serial-invalid-transport");return;}
        if("classic".equals(kind)&&!btAllowed()) {
            requestPermissionForAlias("connect",call,"permissionForList");
            return;
        }
        try {
            JSArray devices=new JSArray();
            if("classic".equals(kind)) {
                BluetoothAdapter adapter=bluetoothAdapter();
                if(adapter==null||!adapter.isEnabled())throw new IOException("bluetooth-disabled");
                Set<BluetoothDevice> bonded=adapter.getBondedDevices();
                if(bonded!=null)for(BluetoothDevice device:bonded) {
                    JSObject row=new JSObject();
                    row.put("id",device.getAddress());
                    row.put("name",device.getName()==null?"Paired Bluetooth":device.getName());
                    devices.put(row);
                }
            } else {
                UsbManager manager=usbManager();
                if(manager==null)throw new IOException("usb-host-unavailable");
                for(UsbSerialDriver driver:UsbSerialProber.getDefaultProber().findAllDrivers(manager)){
                    UsbDevice usb=driver.getDevice();
                    JSObject row=new JSObject();
                    row.put("id",String.valueOf(usb.getDeviceId()));
                    row.put("name","USB "+Integer.toHexString(usb.getVendorId())+":"+Integer.toHexString(usb.getProductId()));
                    devices.put(row);
                }
            }
            JSObject response=new JSObject();response.put("devices",devices);call.resolve(response);
        }catch(SecurityException|IOException error){call.reject("obd-serial-device-list-unavailable");}
    }
    @PermissionCallback
    private void permissionForList(PluginCall call){
        if(btAllowed())listDevices(call);else call.reject("obd-bluetooth-permission-denied");
    }
    @PermissionCallback
    private void permissionForConnect(PluginCall call){
        if(btAllowed())connect(call);else call.reject("obd-bluetooth-permission-denied");
    }
    @PluginMethod
    public void connect(PluginCall call) {
        String kind=call.getString("transport");
        String id=call.getString("id");
        if("classic".equals(kind)){
            if(!btAllowed()){requestPermissionForAlias("connect",call,"permissionForConnect");return;}
            if(id==null||!id.matches("(?i)(?:[0-9a-f]{2}:){5}[0-9a-f]{2}")){
                call.reject("obd-classic-invalid-address");return;
            }
            BluetoothAdapter adapter=bluetoothAdapter();
            if(adapter==null||!adapter.isEnabled()){call.reject("obd-bluetooth-disabled");return;}
            boolean bonded=false;
            try {
                for(BluetoothDevice device:adapter.getBondedDevices()){
                    if(id.equalsIgnoreCase(device.getAddress())){bonded=true;break;}
                }
            }catch(SecurityException denied){call.reject("obd-bluetooth-permission-denied");return;}
            if(!bonded){call.reject("obd-classic-pair-device-first");return;}
            final long ticket;
            synchronized(guard){closeCurrent();ticket=generation;}
            try {
                worker.execute(()->{
                    BluetoothSocket candidate=null;
                    try {
                        if(!btAllowed())throw new IOException("bluetooth-permission-revoked");
                        candidate=adapter.getRemoteDevice(id).createRfcommSocketToServiceRecord(SPP);
                        synchronized(guard){
                            if(ticket!=generation)throw new IOException("cancelled");
                            openingBluetooth=candidate;
                        }
                        candidate.connect();
                        synchronized(guard){
                            if(ticket!=generation)throw new IOException("cancelled");
                            openingBluetooth=null;bluetooth=candidate;
                        }
                        String info=initializeBluetooth(candidate);
                        JSObject result=new JSObject();
                        result.put("connected",true);result.put("transport","classic");
                        result.put("adapter",info);call.resolve(result);
                    }catch(Exception error){
                        synchronized(guard){if(ticket==generation)closeCurrent();}
                        call.reject("obd-classic-connect-failed");
                    }finally{
                        if(candidate!=null){
                            synchronized(guard){if(candidate!=bluetooth)try{candidate.close();}catch(IOException ignored){}}
                        }
                    }
                });
            }catch(RejectedExecutionException error){call.reject("obd-serial-stopped");}
        }else if("usb".equals(kind)) {
            int deviceId;
            try{deviceId=Integer.parseInt(id==null?"":id);}catch(NumberFormatException invalid){call.reject("obd-usb-invalid-device");return;}
            Integer baud=call.getInt("baud");
            if(baud==null)baud=38400;
            if(baud!=9600&&baud!=38400&&baud!=115200){call.reject("obd-usb-unsupported-baud");return;}
            UsbManager manager=usbManager();
            if(manager==null){call.reject("obd-usb-host-unavailable");return;}
            UsbSerialDriver found=null;
            for(UsbSerialDriver candidate:UsbSerialProber.getDefaultProber().findAllDrivers(manager))
                if(candidate.getDevice().getDeviceId()==deviceId){found=candidate;break;}
            if(found==null){call.reject("obd-usb-serial-device-not-found");return;}
            if(!manager.hasPermission(found.getDevice())) {
                requestUsbPermission(call,found.getDevice());
                return;
            }
            final UsbSerialDriver driver=found;
            final int speed=baud;
            final long ticket;
            synchronized(guard){closeCurrent();ticket=generation;}
            try{worker.execute(()->{
                UsbDeviceConnection connection=null;UsbSerialPort candidate=null;
                try {
                    if(!manager.hasPermission(driver.getDevice()))throw new IOException("permission-revoked");
                    connection=manager.openDevice(driver.getDevice());
                    if(connection==null)throw new IOException("usb-device-open-failed");
                    if(driver.getPorts().isEmpty())throw new IOException("usb-no-port");
                    candidate=driver.getPorts().get(0);
                    candidate.open(connection);
                    candidate.setParameters(speed,8,UsbSerialPort.STOPBITS_1,UsbSerialPort.PARITY_NONE);
                    final UsbSerialPort active=candidate;
                    synchronized(guard){
                        if(ticket!=generation)throw new IOException("cancelled");
                        port=active;usbConnection=connection;
                    }
                    String info=initializeUsb(active);
                    JSObject response=new JSObject();
                    response.put("connected",true);response.put("transport","usb");
                    response.put("adapter",info);call.resolve(response);
                }catch(Exception error){
                    synchronized(guard){if(ticket==generation)closeCurrent();}
                    call.reject("obd-usb-connect-failed");
                }finally {
                    synchronized(guard){
                        if(candidate!=null&&candidate!=port)try{candidate.close();}catch(IOException ignored){}
                        if(connection!=null&&connection!=usbConnection)connection.close();
                    }
                }
            });}catch(RejectedExecutionException error){call.reject("obd-serial-stopped");}
        }else call.reject("obd-serial-invalid-transport");
    }
    private void requestUsbPermission(PluginCall call,UsbDevice device) {
        synchronized(guard){
            if(pendingUsb!=null){call.reject("obd-usb-permission-pending");return;}
            pendingUsb=call;
        }
        final BroadcastReceiver callback=new BroadcastReceiver(){
            @Override public void onReceive(Context context,Intent intent){
                if(!USB_PERMISSION.equals(intent.getAction()))return;
                try{getContext().unregisterReceiver(this);}catch(Exception ignored){}
                PluginCall pending;
                synchronized(guard){pending=pendingUsb;pendingUsb=null;receiver=null;}
                if(pending==null)return;
                UsbManager manager=usbManager();
                if(manager!=null && manager.hasPermission(device))connect(pending);
                else pending.reject("obd-usb-permission-denied");
            }
        };
        receiver=callback;
        IntentFilter filter=new IntentFilter(USB_PERMISSION);
        // AndroidX provides RECEIVER_NOT_EXPORTED consistently on API 24+.
        // This callback accepts only this app's explicitly requested USB grant.
        ContextCompat.registerReceiver(getContext(),callback,filter,ContextCompat.RECEIVER_NOT_EXPORTED);
        Intent request=new Intent(USB_PERMISSION).setPackage(getContext().getPackageName());
        PendingIntent pi=PendingIntent.getBroadcast(getContext(),0,request,
            PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0));
        usbManager().requestPermission(device,pi);
    }
    private static String bounded(String raw){
        String result=raw==null?"":raw.trim();
        return result.length()>80?result.substring(0,80):result;
    }
    private static String exchangeBluetooth(BluetoothSocket socket,String command)throws IOException {
        OutputStream out=socket.getOutputStream();InputStream in=socket.getInputStream();
        out.write((command+"\r").getBytes(StandardCharsets.US_ASCII));out.flush();
        socket.getInputStream();
        ByteArrayOutputStream response=new ByteArrayOutputStream();
        long end=System.nanoTime()+6_000_000_000L;
        while(response.size()<4096&&System.nanoTime()<end){
            int value=in.read();
            if(value<0)throw new IOException("bluetooth-link-closed");
            if(value=='>')return response.toString(StandardCharsets.US_ASCII.name());
            if(value=='\n'||value=='\r'||(value>=32&&value<=126))response.write(value);
        }
        throw new IOException("elm-prompt-timeout");
    }
    private static String exchangeUsb(UsbSerialPort serial,String command)throws IOException {
        byte[] data=(command+"\r").getBytes(StandardCharsets.US_ASCII);
        serial.write(data,2000);
        ByteArrayOutputStream response=new ByteArrayOutputStream();
        byte[] buf=new byte[256];
        long end=System.nanoTime()+6_000_000_000L;
        while(response.size()<4096&&System.nanoTime()<end){
            int count=serial.read(buf,500);
            for(int i=0;i<count;i++){
                int value=buf[i]&0xff;
                if(value=='>')return response.toString(StandardCharsets.US_ASCII.name());
                if(value=='\n'||value=='\r'||(value>=32&&value<=126))response.write(value);
                if(response.size()>=4096)break;
            }
        }
        throw new IOException("elm-prompt-timeout");
    }
    private String initializeBluetooth(BluetoothSocket socket)throws IOException {
        String identity=bounded(exchangeBluetooth(socket,"ATI"));
        if(identity.isEmpty())throw new IOException("elm-no-identity");
        for(String cmd:new String[]{"ATE0","ATL0","ATH0","ATSP0"})exchangeBluetooth(socket,cmd);
        return identity;
    }
    private String initializeUsb(UsbSerialPort port)throws IOException {
        String identity=bounded(exchangeUsb(port,"ATI"));
        if(identity.isEmpty())throw new IOException("elm-no-identity");
        for(String cmd:new String[]{"ATE0","ATL0","ATH0","ATSP0"})exchangeUsb(port,cmd);
        return identity;
    }
    @PluginMethod
    public void readPid(PluginCall call) {
        String pid=call.getString("pid");
        if(!validPid(pid)){call.reject("obd-readonly-pid-required");return;}
        try {worker.execute(()->{
            try{
                String raw;
                synchronized(guard){
                    if(bluetooth!=null){
                        if(!btAllowed())throw new IOException("bluetooth-permission-revoked");
                        raw=exchangeBluetooth(bluetooth,"01"+pid);
                    }
                    else if(port!=null)raw=exchangeUsb(port,"01"+pid);
                    else {call.reject("obd-not-connected");return;}
                }
                JSObject reply=new JSObject();reply.put("pid",pid);reply.put("raw",raw);call.resolve(reply);
            }catch(Exception error){disconnectAll();call.reject("obd-serial-read-failed");}
        });}catch(RejectedExecutionException error){call.reject("obd-serial-stopped");}
    }
    @PluginMethod
    public void disconnect(PluginCall call) {
        disconnectAll();call.resolve();
    }
    @Override protected void handleOnPause(){
        disconnectAll();super.handleOnPause();
    }
    @Override protected void handleOnDestroy(){
        disconnectAll();
        if(receiver!=null)try{getContext().unregisterReceiver(receiver);}catch(Exception ignored){}
        if(pendingUsb!=null){pendingUsb.reject("obd-usb-session-closed");pendingUsb=null;}
        worker.shutdownNow();super.handleOnDestroy();
    }
}
