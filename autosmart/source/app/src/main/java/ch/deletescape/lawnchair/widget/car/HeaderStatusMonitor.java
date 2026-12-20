package ch.deletescape.lawnchair.widget.car;

import android.bluetooth.BluetoothAdapter;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.location.LocationManager;
import android.net.ConnectivityManager;
import android.net.wifi.WifiManager;
import android.os.Build;

/** Observe status broadcasts only while the existing launcher is resumed. */
public final class HeaderStatusMonitor {
    private boolean registered;
    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            AutoSmartHeaderProvider.refreshAll(context);
        }
    };

    @SuppressWarnings("deprecation")
    public void start(Context context) {
        if (!registered) {
            IntentFilter filter = new IntentFilter();
            filter.addAction(ConnectivityManager.CONNECTIVITY_ACTION);
            filter.addAction(WifiManager.WIFI_STATE_CHANGED_ACTION);
            filter.addAction(BluetoothAdapter.ACTION_STATE_CHANGED);
            filter.addAction(LocationManager.PROVIDERS_CHANGED_ACTION);
            try {
                if (Build.VERSION.SDK_INT >= 33) {
                    // Bluetooth broadcasts may come from a privileged system app.
                    context.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED);
                } else {
                    context.registerReceiver(receiver, filter);
                }
                registered = true;
            } catch (SecurityException ignored) {
                // Some car head units limit broadcasts; the resume refresh still works.
            }
        }
        AutoSmartHeaderProvider.refreshAll(context);
    }

    public void stop(Context context) {
        if (!registered) return;
        registered = false;
        try {
            context.unregisterReceiver(receiver);
        } catch (IllegalArgumentException ignored) {
            // Receiver may have already been removed during activity teardown.
        }
    }
}
