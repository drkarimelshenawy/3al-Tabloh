package ch.deletescape.lawnchair.widget.car;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkInfo;
import android.os.Build;

/** Read only operating-system state; no radios are toggled by the widget. */
final class HeaderStatus {
    static final int UNKNOWN = -1;
    static final int OFF = 0;
    static final int ON = 1;
    static final int MOBILE = 2;
    final int network;
    final int bluetooth;
    final int gps;

    private HeaderStatus(int network, int bluetooth, int gps) {
        this.network = network;
        this.bluetooth = bluetooth;
        this.gps = gps;
    }

    static HeaderStatus read(Context context) {
        return new HeaderStatus(network(context), bluetooth(context), gps(context));
    }

    @SuppressWarnings("deprecation")
    private static int network(Context context) {
        try {
            ConnectivityManager manager = (ConnectivityManager) context.getSystemService(
                    Context.CONNECTIVITY_SERVICE);
            if (manager == null) return UNKNOWN;
            if (Build.VERSION.SDK_INT >= 23) {
                Network active = manager.getActiveNetwork();
                if (active == null) return OFF;
                NetworkCapabilities capabilities = manager.getNetworkCapabilities(active);
                if (capabilities == null) return OFF;
                if (capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return ON;
                if (capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) return MOBILE;
                return OFF;
            }
            NetworkInfo active = manager.getActiveNetworkInfo();
            if (active == null || !active.isConnected()) return OFF;
            if (active.getType() == ConnectivityManager.TYPE_WIFI) return ON;
            if (active.getType() == ConnectivityManager.TYPE_MOBILE) return MOBILE;
            return OFF;
        } catch (RuntimeException unavailable) {
            return UNKNOWN;
        }
    }

    static boolean bluetoothPermissionMissing(Context context) {
        return Build.VERSION.SDK_INT >= 31 && context.checkSelfPermission(
                Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED;
    }

    private static int bluetooth(Context context) {
        try {
            if (bluetoothPermissionMissing(context)) return UNKNOWN;
            BluetoothManager manager = (BluetoothManager) context.getSystemService(
                    Context.BLUETOOTH_SERVICE);
            BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            return adapter == null ? UNKNOWN : (adapter.isEnabled() ? ON : OFF);
        } catch (RuntimeException unavailable) {
            return UNKNOWN;
        }
    }

    private static int gps(Context context) {
        try {
            LocationManager manager = (LocationManager) context.getSystemService(
                    Context.LOCATION_SERVICE);
            if (manager == null || !manager.getAllProviders().contains(LocationManager.GPS_PROVIDER)) {
                return UNKNOWN;
            }
            return manager.isProviderEnabled(LocationManager.GPS_PROVIDER) ? ON : OFF;
        } catch (RuntimeException unavailable) {
            return UNKNOWN;
        }
    }
}
