package ch.deletescape.lawnchair.widget.car;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

import ch.deletescape.lawnchair.R;
import ch.deletescape.lawnchair.settings.ui.SettingsActivity;

/** Opens only the intended settings screens, falling back on older car firmware. */
public final class HeaderActionActivity extends Activity {
    static final String NETWORK = "network";
    static final String MOBILE = "mobile";
    static final String BLUETOOTH = "bluetooth";
    static final String GPS = "gps";
    static final String LAUNCHER_SETTINGS = "launcher_settings";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        String action = getIntent().getAction();
        Intent target;
        if (NETWORK.equals(action)) target = new Intent(Settings.ACTION_WIFI_SETTINGS);
        else if (MOBILE.equals(action)) target = new Intent(Settings.ACTION_WIRELESS_SETTINGS);
        else if (BLUETOOTH.equals(action)) target = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
        else if (GPS.equals(action)) target = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        else if (LAUNCHER_SETTINGS.equals(action)) target = new Intent(this, SettingsActivity.class);
        else {
            finish();
            return;
        }
        try {
            startActivity(target);
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            try {
                startActivity(new Intent(Settings.ACTION_SETTINGS));
            } catch (ActivityNotFoundException | SecurityException absent) {
                Toast.makeText(this, R.string.activity_not_found, Toast.LENGTH_SHORT).show();
            }
        } finally {
            finish();
        }
    }
}
