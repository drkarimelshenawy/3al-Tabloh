package eg.altabloh.obd;

import android.Manifest;
import android.app.PendingIntent;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.BluetoothSocket;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.hoho.android.usbserial.driver.UsbSerialDriver;
import com.hoho.android.usbserial.driver.UsbSerialPort;
import com.hoho.android.usbserial.driver.UsbSerialProber;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name="ObdNative", permissions={
  @Permission(alias="btConnect",strings={Manifest.permission.BLUETOOTH_CONNECT}),
  @Permission(alias="btScan",strings={Manifest.permission.BLUETOOTH_SCAN}),
  @Permission(alias="legacyLocation",strings={Manifest.permission.ACCESS_FINE_LOCATION}),
  @Permission(alias="lan",strings={"android.permission.ACCESS_LOCAL_NETWORK"})
})
public class ObdNativePlugin extends Plugin {
  private static final UUID SPP=UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
  private static final int MAX_RESPONSE=16384;
  private final ExecutorService executor=Executors.newSingleThreadExecutor();
  private final Handler handler=new Handler(Looper.getMainLooper());
  private volatile Endpoint endpoint;
  private volatile boolean connecting=false;
  private volatile boolean connectCancelled=false;
  private volatile BluetoothSocket pendingClassic;
  private volatile Socket pendingWifi;
  private BroadcastReceiver usbPermissionReceiver;
  private ScanCallback activeBleScan;
  private BluetoothLeScanner scanner;
  private final Map<String,String> foundBle=new LinkedHashMap<>();

  private interface Endpoint {
    String label();
    void write(byte[] bytes) throws Exception;
    int read(byte[] buffer,int ms) throws Exception;
    void close() throws Exception;
  }

  /* Reads come from a background thread, never block the Android main thread. */
  private abstract static class QueueEndpoint implements Endpoint {
    final BlockingQueue<Byte> queue=new ArrayBlockingQueue<>(MAX_RESPONSE);
    volatile boolean stopped=false;
    volatile Exception failure=null;
    void feed(byte[] bytes) {
      for(byte b:bytes) if(!queue.offer(b)) {failure=new IOException("obd-response-too-large");break;}
    }
    public int read(byte[] buffer,int ms) throws Exception {
      if(failure!=null)throw failure;
      Byte first=queue.poll(Math.max(1,ms),TimeUnit.MILLISECONDS);
      if(first==null) {if(failure!=null)throw failure;return 0;}
      buffer[0]=first;
      int n=1;while(n<buffer.length){Byte x=queue.poll();if(x==null)break;buffer[n++]=x;}
      return n;
    }
    void reader(InputStream in) {
      Thread thread=new Thread(()->{
        byte[] buf=new byte[512];
        try {
          int n;while(!stopped&&(n=in.read(buf))!=-1)feed(Arrays.copyOf(buf,n));
          if(!stopped)failure=new IOException("obd-disconnected");
        } catch(Exception ex) {if(!stopped)failure=ex;}
      },"obd-input");
      thread.setDaemon(true);thread.start();
    }
  }

  private static class SocketEndpoint extends QueueEndpoint {
    final String name;
    final InputStream in;
    final OutputStream out;
    final AutoCloseable owner;
    SocketEndpoint(String label,InputStream input,OutputStream output,AutoCloseable closeable){
      name=label;in=input;out=output;owner=closeable;reader(in);
    }
    public String label(){return name;}
    public void write(byte[] data) throws Exception {out.write(data);out.flush();}
    public void close() throws Exception {stopped=true;owner.close();}
  }

  private static class UsbEndpoint implements Endpoint {
    final UsbSerialPort port;
    final UsbDeviceConnection connection;
    UsbEndpoint(UsbSerialPort serial,UsbDeviceConnection device){port=serial;connection=device;}
    public String label(){return "USB serial";}
    public void write(byte[] bytes) throws Exception {port.write(bytes,2500);}
    public int read(byte[] bytes,int ms) throws Exception {return port.read(bytes,Math.max(1,Math.min(500,ms)));}
    public void close() throws Exception {try{port.close();}finally{connection.close();}}
  }

  private final class BleEndpoint extends QueueEndpoint {
    final BluetoothDevice device;
    volatile BluetoothGatt gatt;
    volatile BluetoothGattCharacteristic tx;
    volatile BluetoothGattCharacteristic rx;
    volatile String name="BLE";
    volatile boolean readyOk=false;
    final CountDownLatch ready=new CountDownLatch(1);
    final UUID[][] profiles={
      {uuid16(0x18f0),uuid16(0x2af0),uuid16(0x2af1)},
      {uuid16(0xfff0),uuid16(0xfff1),uuid16(0xfff2)},
      {uuid16(0xffe0),uuid16(0xffe1),uuid16(0xffe1)},
      {UUID.fromString("6e400001-b5a3-f393-e0a9-e50e24dcca9e"),
       UUID.fromString("6e400003-b5a3-f393-e0a9-e50e24dcca9e"),
       UUID.fromString("6e400002-b5a3-f393-e0a9-e50e24dcca9e")}
    };
    BleEndpoint(BluetoothDevice d) {device=d;}
    void open() throws Exception {
      BluetoothGattCallback cb=new BluetoothGattCallback(){
        @Override public void onConnectionStateChange(BluetoothGatt g,int status,int newState){
          if(status==BluetoothGatt.GATT_SUCCESS&&newState==BluetoothProfile.STATE_CONNECTED)g.discoverServices();
          else {failure=new IOException("obd-ble-disconnected");ready.countDown();}
        }
        @Override public void onServicesDiscovered(BluetoothGatt g,int status){
          if(status!=BluetoothGatt.GATT_SUCCESS){failure=new IOException("obd-ble-services");ready.countDown();return;}
          for(UUID[] p:profiles){
            BluetoothGattService s=g.getService(p[0]);if(s==null)continue;
            BluetoothGattCharacteristic receiver=s.getCharacteristic(p[1]);
            BluetoothGattCharacteristic sender=s.getCharacteristic(p[2]);
            if(receiver==null||sender==null)continue;
            int rp=receiver.getProperties(),wp=sender.getProperties();
            if((rp&(BluetoothGattCharacteristic.PROPERTY_NOTIFY|BluetoothGattCharacteristic.PROPERTY_INDICATE))==0 ||
               (wp&(BluetoothGattCharacteristic.PROPERTY_WRITE|BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE))==0)continue;
            BluetoothGattDescriptor ccc=receiver.getDescriptor(UUID.fromString("00002902-0000-1000-8000-00805f9b34fb"));
            if(ccc==null||!g.setCharacteristicNotification(receiver,true))continue;
            rx=receiver;tx=sender;
            ccc.setValue((rp&BluetoothGattCharacteristic.PROPERTY_NOTIFY)!=0 ?
                BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE:BluetoothGattDescriptor.ENABLE_INDICATION_VALUE);
            if(!g.writeDescriptor(ccc)){failure=new IOException("obd-ble-notify");ready.countDown();}
            return;
          }
          failure=new IOException("obd-ble-profile-unsupported");ready.countDown();
        }
        @Override public void onDescriptorWrite(BluetoothGatt g,BluetoothGattDescriptor d,int status){
          readyOk=status==BluetoothGatt.GATT_SUCCESS;
          if(!readyOk)failure=new IOException("obd-ble-notify");ready.countDown();
        }
        @Override public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c,byte[] value){
          if(c.getUuid().equals(rx==null?null:rx.getUuid()))feed(value);
        }
        @Override public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c){
          if(Build.VERSION.SDK_INT<33&&c.getUuid().equals(rx==null?null:rx.getUuid()))feed(c.getValue());
        }
      };
      gatt=device.connectGatt(getContext(),false,cb);
      if(gatt==null||!ready.await(9,TimeUnit.SECONDS)||!readyOk) {
        close();throw failure==null?new IOException("obd-ble-timeout"):failure;
      }
      name=device.getName()==null?"BLE adapter":device.getName();
    }
    public String label(){return name;}
    public void write(byte[] bytes) throws Exception {
      if(stopped||tx==null)throw new IOException("obd-disconnected");
      if(bytes.length>20)throw new IOException("obd-ble-packet-too-large");
      int props=tx.getProperties();
      int type=(props&BluetoothGattCharacteristic.PROPERTY_WRITE)!=0 ?
        BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT:BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE;
      if(Build.VERSION.SDK_INT>=33) {
        if(gatt.writeCharacteristic(tx,bytes,type)!=BluetoothGatt.GATT_SUCCESS)throw new IOException("obd-ble-write");
      }else {tx.setWriteType(type);tx.setValue(bytes);if(!gatt.writeCharacteristic(tx))throw new IOException("obd-ble-write");}
    }
    public void close(){stopped=true;if(gatt!=null){gatt.disconnect();gatt.close();gatt=null;}}
  }

  private static UUID uuid16(int n) {
    return UUID.fromString(String.format(java.util.Locale.ROOT,"0000%04x-0000-1000-8000-00805f9b34fb",n));
  }
  private Socket wifiBoundSocket() throws IOException {
    // An OBD hotspot normally has no Internet; never route this traffic via cellular.
    ConnectivityManager manager=(ConnectivityManager)getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
    if(manager==null)throw new IOException("obd-wifi-not-connected");
    for(Network network:manager.getAllNetworks()){
      NetworkCapabilities capabilities=manager.getNetworkCapabilities(network);
      if(capabilities!=null&&capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI))
        return network.getSocketFactory().createSocket();
    }
    throw new IOException("obd-wifi-not-connected");
  }
  private BluetoothAdapter bluetooth() {
    BluetoothManager manager=(BluetoothManager)getContext().getSystemService(Context.BLUETOOTH_SERVICE);
    return manager==null?null:manager.getAdapter();
  }
  private boolean btConnectAllowed() {
    return Build.VERSION.SDK_INT<31||getPermissionState("btConnect")==PermissionState.GRANTED;
  }
  private boolean btScanAllowed() {
    return Build.VERSION.SDK_INT<31||getPermissionState("btScan")==PermissionState.GRANTED;
  }

  @PluginMethod public void requestBluetooth(PluginCall call){
    if(Build.VERSION.SDK_INT<31){call.resolve(new JSObject().put("granted",true));return;}
    if(btConnectAllowed()&&btScanAllowed()){call.resolve(new JSObject().put("granted",true));return;}
    requestPermissionForAliases(new String[]{"btConnect","btScan"},call,"bluetoothPermissionResult");
  }
  @PermissionCallback private void bluetoothPermissionResult(PluginCall call){
    if(btConnectAllowed()&&btScanAllowed())call.resolve(new JSObject().put("granted",true));
    else call.reject("obd-bluetooth-permission-denied");
  }

  @PluginMethod public void requestBleLegacyLocation(PluginCall call){
    if(Build.VERSION.SDK_INT>=31 || getPermissionState("legacyLocation")==PermissionState.GRANTED){
      call.resolve(new JSObject().put("granted",true));return;
    }
    requestPermissionForAliases(new String[]{"legacyLocation"},call,"legacyLocationResult");
  }
  @PermissionCallback private void legacyLocationResult(PluginCall call){
    if(getPermissionState("legacyLocation")==PermissionState.GRANTED)
      call.resolve(new JSObject().put("granted",true));
    else call.reject("obd-legacy-ble-location-permission-denied");
  }

  @PluginMethod public void listDevices(PluginCall call){
    String type=call.getString("type","");
    JSArray entries=new JSArray();
    try {
      if("classic".equals(type)){
        if(!btConnectAllowed())throw new SecurityException("obd-bluetooth-permission-required");
        BluetoothAdapter adapter=bluetooth();
        if(adapter!=null)for(BluetoothDevice d:adapter.getBondedDevices()){
          entries.put(new JSObject().put("id",d.getAddress()).put("label",d.getName()==null?"Paired adapter":d.getName()));
        }
      }else if("usb".equals(type)){
        UsbManager manager=(UsbManager)getContext().getSystemService(Context.USB_SERVICE);
        for(UsbSerialDriver driver:UsbSerialProber.getDefaultProber().findAllDrivers(manager)){
          UsbDevice d=driver.getDevice();
          entries.put(new JSObject().put("id",String.valueOf(d.getDeviceId()))
            .put("label","USB VID "+d.getVendorId()+" PID "+d.getProductId())
            .put("authorized",manager.hasPermission(d))
            .put("portCount",driver.getPorts().size()));
        }
      }else throw new IllegalArgumentException("obd-transport-unsupported");
      call.resolve(new JSObject().put("devices",entries));
    }catch(Exception e){call.reject(e.getMessage()==null?"obd-list-failed":e.getMessage());}
  }

  @PluginMethod public void scanBle(PluginCall call){
    if(Build.VERSION.SDK_INT<31&&getPermissionState("legacyLocation")!=PermissionState.GRANTED){
      call.reject("obd-legacy-ble-location-permission-required");return;
    }
    if(!btScanAllowed()||!btConnectAllowed()){call.reject("obd-bluetooth-permission-required");return;}
    BluetoothAdapter adapter=bluetooth();
    if(adapter==null||!adapter.isEnabled()){call.reject("obd-bluetooth-disabled");return;}
    if(activeBleScan!=null){call.reject("obd-scan-busy");return;}
    scanner=adapter.getBluetoothLeScanner();
    if(scanner==null){call.reject("obd-ble-scanner-unavailable");return;}
    foundBle.clear();
    activeBleScan=new ScanCallback(){
      @Override public void onScanResult(int type,ScanResult result){
        BluetoothDevice device=result.getDevice();
        if(device!=null)foundBle.put(device.getAddress(),device.getName()==null?"BLE device":device.getName());
      }
      @Override public void onScanFailed(int errorCode){
        if(activeBleScan!=null)finishBleScan(call);
      }
    };
    try{scanner.startScan(activeBleScan);handler.postDelayed(()->finishBleScan(call),6500);}
    catch(Exception e){activeBleScan=null;call.reject("obd-ble-scan-failed");}
  }
  private void finishBleScan(PluginCall call){
    ScanCallback cb=activeBleScan;if(cb==null)return;activeBleScan=null;
    try{scanner.stopScan(cb);}catch(Exception ignored){}
    JSArray result=new JSArray();
    for(Map.Entry<String,String> entry:foundBle.entrySet())
      result.put(new JSObject().put("id",entry.getKey()).put("label",entry.getValue()));
    call.resolve(new JSObject().put("devices",result));
  }

  @PluginMethod public void requestUsb(PluginCall call){
    try{
      UsbManager manager=(UsbManager)getContext().getSystemService(Context.USB_SERVICE);
      UsbDevice device=usbDevice(manager,call.getString("id",""));
      if(device==null){call.reject("obd-usb-device-missing");return;}
      if(manager.hasPermission(device)){call.resolve(new JSObject().put("granted",true));return;}
      if(usbPermissionReceiver!=null){call.reject("obd-usb-permission-busy");return;}
      final String action=getContext().getPackageName()+".USB_OBD_PERMISSION";
      usbPermissionReceiver=new BroadcastReceiver(){
        @Override public void onReceive(Context context,Intent intent){
          if(!action.equals(intent.getAction()))return;
          UsbDevice received;
          if(Build.VERSION.SDK_INT>=33)received=intent.getParcelableExtra(UsbManager.EXTRA_DEVICE,UsbDevice.class);
          else received=intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
          if(received==null||received.getDeviceId()!=device.getDeviceId())return;
          try{getContext().unregisterReceiver(this);}catch(Exception ignored){}
          usbPermissionReceiver=null;
          if(intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED,false))
            call.resolve(new JSObject().put("granted",true));
          else call.reject("obd-usb-permission-denied");
        }
      };
      IntentFilter filter=new IntentFilter(action);
      if(Build.VERSION.SDK_INT>=33)getContext().registerReceiver(usbPermissionReceiver,filter,Context.RECEIVER_NOT_EXPORTED);
      else getContext().registerReceiver(usbPermissionReceiver,filter);
      Intent intent=new Intent(action).setPackage(getContext().getPackageName());
      int flags=PendingIntent.FLAG_UPDATE_CURRENT;
      if(Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
      PendingIntent pending=PendingIntent.getBroadcast(getContext(),device.getDeviceId(),intent,flags);
      manager.requestPermission(device,pending);
    }catch(Exception e){call.reject("obd-usb-permission-failed");}
  }
  private UsbDevice usbDevice(UsbManager manager,String id){
    for(UsbDevice device:manager.getDeviceList().values())if(String.valueOf(device.getDeviceId()).equals(id))return device;
    return null;
  }

  @PluginMethod public void connect(PluginCall call){
    if(connecting||endpoint!=null){call.reject("obd-already-connected");return;}
    String type=call.getString("type","");
    String id=call.getString("id","");
    String host=call.getString("host","");
    int port=call.getInt("port",35000);
    int baud=call.getInt("baud",38400);
    int serialPort=call.getInt("serialPort",0);
    boolean insecure=call.getBoolean("insecure",false);
    try {
      if("wifi".equals(type)){ObdReadPolicy.localIpv4(host);ObdReadPolicy.validPort(port);
        if(Build.VERSION.SDK_INT>=37&&getContext().getApplicationInfo().targetSdkVersion>=37&&getPermissionState("lan")!=PermissionState.GRANTED){call.reject("obd-local-network-permission-required");return;}}
      else if("classic".equals(type)||"ble".equals(type)){
        if(!btConnectAllowed())throw new SecurityException("obd-bluetooth-permission-required");
        if(!id.matches("(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}"))throw new IllegalArgumentException("obd-invalid-address");
      }else if("usb".equals(type)){
        if(!id.matches("[0-9]{1,10}"))throw new IllegalArgumentException("obd-invalid-usb-id");
        ObdReadPolicy.validBaud(baud);
        if(serialPort<0||serialPort>31)throw new IllegalArgumentException("obd-usb-port-unsupported");
      }else throw new IllegalArgumentException("obd-transport-unsupported");
    }catch(Exception e){call.reject(e.getMessage());return;}
    connectCancelled=false;
    connecting=true;
    executor.execute(()->{
      Endpoint created=null;
      try{
        if("wifi".equals(type)){
          Socket socket=wifiBoundSocket();
          pendingWifi=socket;
          try{
            socket.connect(new InetSocketAddress(host,port),3500);
            if(connectCancelled)throw new IOException("obd-connect-cancelled");
            socket.setTcpNoDelay(true);
            created=new SocketEndpoint("Wi-Fi "+host+":"+port,socket.getInputStream(),socket.getOutputStream(),socket);
          }finally{
            pendingWifi=null;
            if(created==null)try{socket.close();}catch(IOException ignored){}
          }
        }else if("classic".equals(type)){
          BluetoothAdapter bt=bluetooth();
          if(bt==null)throw new IOException("obd-bluetooth-unavailable");
          BluetoothDevice device=bt.getRemoteDevice(id);
          // Insecure SPP is opt-in only, never an automatic downgrade.
          BluetoothSocket socket=insecure?device.createInsecureRfcommSocketToServiceRecord(SPP):
              device.createRfcommSocketToServiceRecord(SPP);
          pendingClassic=socket;
          final Runnable abort=()->{
            if(pendingClassic==socket)try{socket.close();}catch(IOException ignored){}
          };
          handler.postDelayed(abort,12000);
          try{
            // Android recommends cancelling discovery before RFCOMM connect.
            bt.cancelDiscovery();
            socket.connect();
            if(connectCancelled)throw new IOException("obd-connect-cancelled");
            created=new SocketEndpoint("Bluetooth Classic "+(device.getName()==null?"OBD":device.getName()),
              socket.getInputStream(),socket.getOutputStream(),socket);
          }finally{
            handler.removeCallbacks(abort);
            pendingClassic=null;
            if(created==null)try{socket.close();}catch(IOException ignored){}
          }
        }else if("usb".equals(type)){
          UsbManager usb=(UsbManager)getContext().getSystemService(Context.USB_SERVICE);
          UsbDevice device=usbDevice(usb,id);
          if(device==null)throw new IOException("obd-usb-device-missing");
          if(!usb.hasPermission(device))throw new IOException("obd-usb-permission-required");
          UsbSerialDriver selected=null;
          for(UsbSerialDriver driver:UsbSerialProber.getDefaultProber().findAllDrivers(usb))
            if(driver.getDevice().getDeviceId()==device.getDeviceId()){selected=driver;break;}
          if(selected==null||selected.getPorts().isEmpty())throw new IOException("obd-usb-driver-unsupported");
          if(serialPort>=selected.getPorts().size())throw new IOException("obd-usb-port-unsupported");
          UsbDeviceConnection usbConnection=usb.openDevice(device);
          if(usbConnection==null)throw new IOException("obd-usb-open-failed");
          UsbSerialPort serial=selected.getPorts().get(serialPort);
          try{serial.open(usbConnection);serial.setParameters(baud,8,UsbSerialPort.STOPBITS_1,UsbSerialPort.PARITY_NONE);}
          catch(Exception e){try{serial.close();}catch(Exception ignored){}usbConnection.close();throw e;}
          created=new UsbEndpoint(serial,usbConnection);
        }else{
          BluetoothAdapter bt=bluetooth();if(bt==null)throw new IOException("obd-bluetooth-unavailable");
          BleEndpoint ble=new BleEndpoint(bt.getRemoteDevice(id));
          ble.open();created=ble;
        }
        if(connectCancelled){
          if(created!=null)try{created.close();}catch(Exception ignored){}
          throw new IOException("obd-connect-cancelled");
        }
        endpoint=created;
        call.resolve(new JSObject().put("label",created.label()).put("type",type));
      }catch(Exception error){
        if(created!=null)try{created.close();}catch(Exception ignored){}
        call.reject(error.getMessage()==null?"obd-connect-failed":error.getMessage());
      }finally{connecting=false;connectCancelled=false;}
    });
  }

  @PluginMethod public void query(PluginCall call){
    final String cmd;
    try{cmd=ObdReadPolicy.allow(call.getString("command",""));}
    catch(Exception e){call.reject("obd-command-not-allowed");return;}
    int timeout=call.getInt("timeout",5000);
    if(timeout<500||timeout>35000){call.reject("obd-timeout-invalid");return;}
    executor.execute(()->{
      Endpoint current=endpoint;
      if(current==null){call.reject("obd-not-connected");return;}
      try{
        byte[] bytes=(cmd+"\r").getBytes(StandardCharsets.US_ASCII);
        current.write(bytes);
        StringBuilder response=new StringBuilder();
        byte[] incoming=new byte[256];
        long deadline=System.nanoTime()+TimeUnit.MILLISECONDS.toNanos(timeout);
        while(System.nanoTime()<deadline){
          int remaining=(int)Math.min(500,Math.max(1,TimeUnit.NANOSECONDS.toMillis(deadline-System.nanoTime())));
          int count=current.read(incoming,remaining);
          if(count<=0)continue;
          for(int i=0;i<count;i++){
            int v=incoming[i]&255;
            if(v=='>'){call.resolve(new JSObject().put("response",response.toString()));return;}
            if(response.length()>=MAX_RESPONSE)throw new IOException("obd-response-too-large");
            if(v<128)response.append((char)v);
          }
        }
        throw new IOException("obd-timeout");
      }catch(Exception e){
        if(endpoint==current){endpoint=null;try{current.close();}catch(Exception ignored){}}
        call.reject(e.getMessage()==null?"obd-query-failed":e.getMessage());
      }
    });
  }

  private void abortPendingConnections(){
    connectCancelled=true;
    BluetoothSocket bluetoothSocket=pendingClassic;
    pendingClassic=null;
    if(bluetoothSocket!=null)try{bluetoothSocket.close();}catch(Exception ignored){}
    Socket wifiSocket=pendingWifi;
    pendingWifi=null;
    if(wifiSocket!=null)try{wifiSocket.close();}catch(Exception ignored){}
  }
  @PluginMethod public void disconnect(PluginCall call){
    abortPendingConnections();
    Endpoint previous=endpoint;endpoint=null;
    if(previous!=null)try{previous.close();}catch(Exception ignored){}
    call.resolve(new JSObject().put("closed",true));
  }
  @Override protected void handleOnDestroy(){
    abortPendingConnections();
    Endpoint old=endpoint;endpoint=null;
    if(old!=null)try{old.close();}catch(Exception ignored){}
    if(activeBleScan!=null&&scanner!=null)try{scanner.stopScan(activeBleScan);}catch(Exception ignored){}
    if(usbPermissionReceiver!=null)try{getContext().unregisterReceiver(usbPermissionReceiver);}catch(Exception ignored){}
    executor.shutdownNow();
    super.handleOnDestroy();
  }
}
