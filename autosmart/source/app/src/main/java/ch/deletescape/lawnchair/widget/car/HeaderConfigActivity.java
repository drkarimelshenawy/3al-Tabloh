package ch.deletescape.lawnchair.widget.car;

import android.Manifest;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;

import ch.deletescape.lawnchair.R;

/** The native widget configuration flow; edits are not persisted until Save. */
public final class HeaderConfigActivity extends Activity {
    private static final int REQUEST_BLUETOOTH = 19;
    private static final int[] ELEMENTS = {
        HeaderPreferences.LOGO, HeaderPreferences.CLOCK, HeaderPreferences.DATE,
        HeaderPreferences.SETTINGS, HeaderPreferences.NETWORK,
        HeaderPreferences.BLUETOOTH, HeaderPreferences.GPS
    };
    private static final int[] LABELS = {
        R.string.autosmart_header_logo, R.string.autosmart_header_time,
        R.string.autosmart_header_date, R.string.autosmart_header_settings,
        R.string.autosmart_header_network, R.string.autosmart_header_bluetooth,
        R.string.autosmart_header_gps
    };

    private int widgetId;
    private boolean landscape;
    private final HeaderPreferences.Style[] draft = new HeaderPreferences.Style[2];
    private final Switch[] toggles = new Switch[ELEMENTS.length];
    private Spinner accent;
    private Spinner background;
    private Button bluetoothPermission;
    private boolean switching;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        widgetId = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID);
        setResult(RESULT_CANCELED, resultIntent());
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID
                || !AutoSmartHeaderProvider.ownsWidget(this, widgetId)) {
            finish();
            return;
        }
        draft[0] = HeaderPreferences.read(this, widgetId, false);
        draft[1] = HeaderPreferences.read(this, widgetId, true);
        landscape = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        if (state != null) {
            landscape = state.getBoolean("landscape", landscape);
            for (int i = 0; i < 2; i++) {
                int[] values = state.getIntArray("style" + i);
                if (values != null && values.length == 3) {
                    draft[i] = new HeaderPreferences.Style(values[0], values[1], values[2]);
                }
            }
        }
        buildScreen();
        showDraft();
    }

    private void buildScreen() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setClipToPadding(false);
        // App applies edge-to-edge system bar insets to non-launcher activities on API 35+.
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setPadding(dp(20), dp(12), dp(20), dp(20));
        scroll.addView(column);
        setContentView(scroll);

        TextView title = label(R.string.autosmart_header_customize, 24);
        title.setPadding(0, 0, 0, dp(12));
        column.addView(title);

        RadioGroup orientation = new RadioGroup(this);
        orientation.setOrientation(RadioGroup.HORIZONTAL);
        RadioButton portraitButton = new RadioButton(this);
        portraitButton.setId(View.generateViewId());
        portraitButton.setText(R.string.autosmart_header_portrait);
        RadioButton landscapeButton = new RadioButton(this);
        landscapeButton.setId(View.generateViewId());
        landscapeButton.setText(R.string.autosmart_header_landscape);
        orientation.addView(portraitButton, new RadioGroup.LayoutParams(0, dp(48), 1));
        orientation.addView(landscapeButton, new RadioGroup.LayoutParams(0, dp(48), 1));
        orientation.check(landscape ? landscapeButton.getId() : portraitButton.getId());
        column.addView(orientation);

        for (int i = 0; i < toggles.length; i++) {
            Switch toggle = new Switch(this);
            toggle.setText(LABELS[i]);
            toggle.setMinHeight(dp(48));
            toggle.setGravity(Gravity.CENTER_VERTICAL);
            toggles[i] = toggle;
            column.addView(toggle, new LinearLayout.LayoutParams(-1, -2));
        }

        column.addView(label(R.string.autosmart_header_accent, 16));
        accent = spinner(R.array.autosmart_header_accents);
        column.addView(accent, new LinearLayout.LayoutParams(-1, dp(48)));
        column.addView(label(R.string.autosmart_header_background, 16));
        background = spinner(R.array.autosmart_header_backgrounds);
        column.addView(background, new LinearLayout.LayoutParams(-1, dp(48)));

        bluetoothPermission = new Button(this);
        bluetoothPermission.setText(R.string.autosmart_header_allow_bluetooth);
        bluetoothPermission.setOnClickListener(v -> {
            if (Build.VERSION.SDK_INT >= 31 && HeaderStatus.bluetoothPermissionMissing(this)) {
                requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, REQUEST_BLUETOOTH);
            }
        });
        column.addView(bluetoothPermission);
        updateBluetoothButton();

        Button reset = new Button(this);
        reset.setText(R.string.autosmart_header_reset);
        reset.setOnClickListener(v -> {
            draft[index()] = HeaderPreferences.Style.defaults();
            showDraft();
        });
        column.addView(reset);

        LinearLayout buttons = new LinearLayout(this);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        Button cancel = new Button(this);
        cancel.setText(android.R.string.cancel);
        cancel.setOnClickListener(v -> finish());
        Button save = new Button(this);
        save.setText(R.string.autosmart_header_save);
        save.setOnClickListener(v -> save());
        buttons.addView(cancel, new LinearLayout.LayoutParams(0, dp(52), 1));
        buttons.addView(save, new LinearLayout.LayoutParams(0, dp(52), 1));
        column.addView(buttons);

        orientation.setOnCheckedChangeListener((group, checked) -> {
            if (switching) return;
            captureDraft();
            landscape = checked == landscapeButton.getId();
            showDraft();
        });
    }

    private TextView label(int resource, int size) {
        TextView text = new TextView(this);
        text.setText(resource);
        text.setTextSize(size);
        return text;
    }

    private Spinner spinner(int choices) {
        Spinner spinner = new Spinner(this);
        ArrayAdapter<CharSequence> adapter = ArrayAdapter.createFromResource(this, choices,
                android.R.layout.simple_spinner_item);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinner.setAdapter(adapter);
        return spinner;
    }

    private int index() { return landscape ? 1 : 0; }

    private void showDraft() {
        switching = true;
        HeaderPreferences.Style style = draft[index()];
        for (int i = 0; i < toggles.length; i++) toggles[i].setChecked(style.shows(ELEMENTS[i]));
        accent.setSelection(style.accent);
        background.setSelection(style.background);
        switching = false;
    }

    private void captureDraft() {
        if (accent == null || background == null) return;
        int elements = 0;
        for (int i = 0; i < toggles.length; i++) {
            if (toggles[i].isChecked()) elements |= ELEMENTS[i];
        }
        draft[index()] = new HeaderPreferences.Style(elements,
                accent.getSelectedItemPosition(), background.getSelectedItemPosition());
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (accent == null) return;
        captureDraft();
        out.putBoolean("landscape", landscape);
        for (int i = 0; i < 2; i++) {
            HeaderPreferences.Style style = draft[i];
            out.putIntArray("style" + i, new int[]{style.elements, style.accent, style.background});
        }
    }

    private void save() {
        if (!AutoSmartHeaderProvider.ownsWidget(this, widgetId)) {
            finish();
            return;
        }
        captureDraft();
        HeaderPreferences.save(this, widgetId, draft[0], draft[1]);
        AutoSmartHeaderProvider.update(this, AppWidgetManager.getInstance(this), widgetId);
        setResult(RESULT_OK, resultIntent());
        finish();
    }

    private Intent resultIntent() {
        return new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
    }

    private void updateBluetoothButton() {
        if (bluetoothPermission != null) {
            bluetoothPermission.setVisibility(HeaderStatus.bluetoothPermissionMissing(this)
                    ? View.VISIBLE : View.GONE);
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == REQUEST_BLUETOOTH) {
            updateBluetoothButton();
            AutoSmartHeaderProvider.refreshAll(this);
        }
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
