package com.altabloh.app;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * Experimental Wi-Fi ELM327 transport. One on-demand session, only seven
 * Mode 01 read-only PIDs. No server, persistence, scanning or background work.
 * No Bluetooth permissions. Optional diagnostic Mode 04 requires explicit confirmed=true.
 */
@CapacitorPlugin(name = "TablohObdWifi")
public class TablohObdWifiPlugin extends Plugin {
    private static boolean diagnosticAllowed(String command,boolean confirmed){
        if("04".equals(command))return confirmed;
        return (command!=null&&command.matches("01[0-9A-F]{2}"))||java.util.Arrays.asList("0100","0120","0140","0101","03","07","0A","020200","020500","020C00","020D00").contains(command);
    }

    private static final String[] ALLOWED = {"05", "0C", "0D", "0F", "11", "2F", "42"};
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Object lock = new Object();
    private Socket session;
    private long generation = 0;

    private static boolean allowedPid(String pid) {
        if (pid == null) return false;
        for (String allowed : ALLOWED) if (allowed.equals(pid)) return true;
        return false;
    }

    /** Numeric RFC1918 IPv4 only; never DNS, public hosts or URL schemes. */
    private static byte[] privateIpv4(String value) {
        if (value == null || !value.matches("[0-9.]{7,15}")) return null;
        String[] parts = value.split("\\.", -1);
        if (parts.length != 4) return null;
        byte[] result = new byte[4];
        int[] num = new int[4];
        for (int i = 0; i < 4; i++) {
            if (parts[i].isEmpty() || parts[i].length() > 3 ||
                (parts[i].length() > 1 && parts[i].startsWith("0"))) return null;
            try {
                num[i] = Integer.parseInt(parts[i]);
            } catch (NumberFormatException invalid) {
                return null;
            }
            if (num[i] < 0 || num[i] > 255) return null;
            result[i] = (byte) num[i];
        }
        if (num[3] == 0 || num[3] == 255) return null;
        boolean privateIp = num[0] == 10 ||
            (num[0] == 172 && num[1] >= 16 && num[1] <= 31) ||
            (num[0] == 192 && num[1] == 168);
        return privateIp ? result : null;
    }

    private void closeLocked() {
        Socket old = session;
        session = null;
        if (old != null) {
            try { old.close(); } catch (IOException ignored) {}
        }
    }

    private void stop() {
        finishDiscovery("mdns-discovery-cancelled");
        synchronized (lock) {
            generation++;
            closeLocked();
        }
    }

    private Network localNetwork() throws IOException {
        ConnectivityManager manager = (ConnectivityManager)
            getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        if (manager == null) throw new IOException("local-network-unavailable");
        Network ethernet = null;
        for (Network n : manager.getAllNetworks()) {
            NetworkCapabilities caps = manager.getNetworkCapabilities(n);
            if (caps == null) continue;
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return n;
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) ethernet = n;
        }
        if (ethernet != null) return ethernet;
        throw new IOException("wifi-or-ethernet-required");
    }

    /** Bounded ELM prompt-based exchange; never allow arbitrary user commands. */
    private static String exchange(Socket socket, String command) throws IOException {
        OutputStream out = socket.getOutputStream();
        InputStream in = socket.getInputStream();
        out.write((command + "\r").getBytes(StandardCharsets.US_ASCII));
        out.flush();
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        long deadline = System.nanoTime() + 6_000_000_000L;
        while (buf.size() < 4096 && System.nanoTime() < deadline) {
            int ch = in.read();  // socket SO_TIMEOUT also bounds a stalled adapter
            if (ch == -1) throw new IOException("adapter-closed");
            if (ch == '>') return buf.toString(StandardCharsets.US_ASCII.name());
            if (ch == '\r' || ch == '\n' || (ch >= 32 && ch <= 126)) buf.write(ch);
        }
        throw new IOException("adapter-prompt-unavailable");
    }

    private android.net.nsd.NsdManager discoveryManager;
    private android.net.nsd.NsdManager.DiscoveryListener discoveryListener;
    private PluginCall discoveryCall;
    private com.getcapacitor.JSArray discovered=new com.getcapacitor.JSArray();
    private int discoveryGeneration;
    private void finishDiscovery(String error){
        android.net.nsd.NsdManager manager;android.net.nsd.NsdManager.DiscoveryListener listener;PluginCall call;com.getcapacitor.JSArray rows;
        synchronized(lock){manager=discoveryManager;listener=discoveryListener;call=discoveryCall;rows=discovered;discoveryManager=null;discoveryListener=null;discoveryCall=null;discoveryGeneration++;}
        if(manager!=null&&listener!=null)try{manager.stopServiceDiscovery(listener);}catch(Exception ignored){}
        if(call!=null){if(error==null){JSObject result=new JSObject();result.put("devices",rows);result.put("discovery","mdns-advertised-elm327-only");call.resolve(result);}else call.reject(error);}
    }
    @PluginMethod public void discover(PluginCall call){
        synchronized(lock){if(discoveryCall!=null||session!=null){call.reject("obd-busy");return;}}
        try{localNetwork();}catch(Exception e){call.reject("wifi-or-ethernet-required");return;}
        final int mark;synchronized(lock){discoveryCall=call;discovered=new com.getcapacitor.JSArray();mark=++discoveryGeneration;}
        android.net.nsd.NsdManager manager=(android.net.nsd.NsdManager)getContext().getSystemService(Context.NSD_SERVICE);
        if(manager==null){finishDiscovery("mdns-unavailable");return;}
        android.net.nsd.NsdManager.DiscoveryListener listener=new android.net.nsd.NsdManager.DiscoveryListener(){
            public void onDiscoveryStarted(String type){}
            public void onDiscoveryStopped(String type){}
            public void onStartDiscoveryFailed(String type,int error){synchronized(lock){if(mark!=discoveryGeneration)return;}finishDiscovery("mdns-discovery-failed");}
            public void onStopDiscoveryFailed(String type,int error){}
            public void onServiceLost(android.net.nsd.NsdServiceInfo service){}
            public void onServiceFound(android.net.nsd.NsdServiceInfo service){
                synchronized(lock){if(mark!=discoveryGeneration)return;}
                try{manager.resolveService(service,new android.net.nsd.NsdManager.ResolveListener(){
                    public void onResolveFailed(android.net.nsd.NsdServiceInfo info,int error){}
                    public void onServiceResolved(android.net.nsd.NsdServiceInfo info){
                        if(!(info.getHost() instanceof java.net.Inet4Address)||info.getPort()<1||info.getPort()>65535)return;
                        String host=info.getHost().getHostAddress();if(privateIpv4(host)==null)return;
                        synchronized(lock){if(mark!=discoveryGeneration||discovered.length()>=32)return;JSObject row=new JSObject();row.put("host",host);row.put("port",info.getPort());row.put("id",host+":"+info.getPort());row.put("name",info.getServiceName());discovered.put(row);}
                    }
                });}catch(Exception ignored){}
            }
        };
        synchronized(lock){discoveryManager=manager;discoveryListener=listener;}
        try{manager.discoverServices("_elm327._tcp.",android.net.nsd.NsdManager.PROTOCOL_DNS_SD,listener);new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(()->{synchronized(lock){if(mark!=discoveryGeneration)return;}finishDiscovery(null);},8000);}
        catch(Exception e){finishDiscovery("mdns-discovery-unavailable");}
    }
    @PluginMethod public void connectionStatus(PluginCall call){JSObject out=new JSObject();synchronized(lock){out.put("connected",session!=null&&!session.isClosed());}call.resolve(out);}
    @PluginMethod public void diagnostic(PluginCall call){
        final String command=call.getString("command");
        if(command==null||!diagnosticAllowed(command,Boolean.TRUE.equals(call.getBoolean("confirmed",false)))){call.reject("diagnostic-command-not-allowed-or-confirmation-required");return;}
        try{io.execute(()->{Socket socket;synchronized(lock){socket=session;}if(socket==null||socket.isClosed()){call.reject("not-connected");return;}try{String raw=exchange(socket,command);JSObject out=new JSObject();out.put("command",command);out.put("raw",raw);call.resolve(out);}catch(Exception e){synchronized(lock){generation++;closeLocked();}call.reject("diagnostic-read-failed");}});}catch(RejectedExecutionException e){call.reject("plugin-stopped");}
    }
    @PluginMethod
    public void connect(PluginCall call) {
        String host = call.getString("host");
        Integer port = call.getInt("port");
        byte[] ip = privateIpv4(host);
        if (ip == null || port == null || port < 1 || port > 65535) {
            call.reject("obd-wifi-invalid-private-endpoint");
            return;
        }
        // Android 17+ needs an explicit local-network permission integration.
        if (getContext().getApplicationInfo().targetSdkVersion >= 37) {
            call.unavailable("obd-wifi-android17-permission-not-implemented");
            return;
        }
        final long ticket;
        synchronized (lock) {
            ticket = ++generation;
            closeLocked();
        }
        try {
            io.execute(() -> {
                Socket candidate = null;
                try {
                    Network network = localNetwork();
                    candidate = network.getSocketFactory().createSocket();
                    candidate.setTcpNoDelay(true);
                    candidate.setSoTimeout(2500);
                    candidate.connect(new InetSocketAddress(InetAddress.getByAddress(ip), port), 3000);
                    String adapter = exchange(candidate, "ATI").trim();
                    if (adapter.isEmpty()) throw new IOException("adapter-no-identity");
                    exchange(candidate, "ATE0");
                    exchange(candidate, "ATL0");
                    exchange(candidate, "ATH0");
                    exchange(candidate, "ATSP0");
                    synchronized (lock) {
                        if (ticket != generation) throw new IOException("session-cancelled");
                        session = candidate;
                        candidate = null;
                    }
                    JSObject result = new JSObject();
                    result.put("connected", true);
                    result.put("adapter", adapter.length() > 80 ? adapter.substring(0, 80) : adapter);
                    result.put("transport", "wifi-tcp");
                    call.resolve(result);
                } catch (Exception failed) {
                    call.reject("obd-wifi-connect-failed");
                } finally {
                    if (candidate != null) {
                        try { candidate.close(); } catch (IOException ignored) {}
                    }
                }
            });
        } catch (RejectedExecutionException stopped) {
            call.reject("obd-wifi-plugin-stopped");
        }
    }

    @PluginMethod
    public void readPid(PluginCall call) {
        String pid = call.getString("pid");
        if (!allowedPid(pid)) {
            call.reject("obd-wifi-readonly-pid-required");
            return;
        }
        try {
            io.execute(() -> {
                Socket socket;
                synchronized (lock) { socket = session; }
                if (socket == null || socket.isClosed()) {
                    call.reject("obd-wifi-not-connected");
                    return;
                }
                try {
                    String raw = exchange(socket, "01" + pid);
                    JSObject reply = new JSObject();
                    reply.put("pid", pid);
                    reply.put("raw", raw);
                    call.resolve(reply);
                } catch (Exception failed) {
                    synchronized (lock) {
                        if (socket == session) {
                            generation++;
                            closeLocked();
                        }
                    }
                    call.reject("obd-wifi-read-failed");
                }
            });
        } catch (RejectedExecutionException stopped) {
            call.reject("obd-wifi-plugin-stopped");
        }
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        stop();
        call.resolve();
    }

    @Override
    protected void handleOnPause() {
        stop();
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        stop();
        io.shutdownNow();
        super.handleOnDestroy();
    }
}
