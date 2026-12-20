package ch.deletescape.lawnchair.widget.car;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.ContextThemeWrapper;
import android.widget.RemoteViews;

import ch.deletescape.lawnchair.R;
import ch.deletescape.lawnchair.Utilities;

/** Framework AppWidget, hosted through the same picker and workspace as external widgets. */
public final class AutoSmartHeaderProvider extends AppWidgetProvider {
    private static final int MUTED = 0xff8395a6;
    private static final int UNKNOWN = 0xffdcebfA;
    private static final int CAR_ACCENT = 0xff5dceff;

    static boolean ownsWidget(Context context, int id) {
        if (CarWidgetRegistry.local(id)) {
            try (android.database.Cursor cursor = context.getContentResolver().query(
                    ch.deletescape.lawnchair.LauncherSettings.Favorites.CONTENT_URI,
                    new String[]{"_id"}, "appWidgetId=? AND appWidgetProvider=?",
                    new String[]{Integer.toString(id),component(context).flattenToString()},null)) {
                return cursor != null && cursor.moveToFirst();
            }
        }
        AppWidgetProviderInfo info = AppWidgetManager.getInstance(context).getAppWidgetInfo(id);
        return info != null && isProvider(context, info.provider);
    }

    public static boolean isProvider(Context context, ComponentName provider) {
        return component(context).equals(provider);
    }

    private static ComponentName component(Context context) {
        return new ComponentName(context, AutoSmartHeaderProvider.class);
    }

    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(component(context));
        if (ids.length != 0) updateAll(context, manager, ids);
    }

    private static void updateAll(Context context, AppWidgetManager manager, int[] ids) {
        HeaderStatus status = HeaderStatus.read(context);
        for (int id : ids) update(context, manager, id, status);
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        updateAll(context, manager, ids);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager,
            int id, Bundle newOptions) {
        update(context, manager, id);
    }

    @Override public void onDeleted(Context context, int[] ids) {
        for (int id : ids) HeaderPreferences.delete(context, id);
    }

    @Override public void onRestored(Context context, int[] oldIds, int[] newIds) {
        HeaderPreferences.restore(context, oldIds, newIds);
        // AppWidgetProvider will call onUpdate for newIds after onRestored.
    }

    static void update(Context context, AppWidgetManager manager, int id) {
        update(context, manager, id, HeaderStatus.read(context));
    }

    private static void update(Context context, AppWidgetManager manager, int id, HeaderStatus status) {
        if (!ownsWidget(context, id)) return;
        if (CarWidgetRegistry.local(id)) { CarData.get(context).changed(); return; }
        Bundle options = manager.getAppWidgetOptions(id);
        // Legacy widget size ranges report portrait as narrow/tall and landscape as wide/short.
        int minWidth = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 272);
        int maxWidth = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, minWidth);
        int minHeight = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 56);
        int maxHeight = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, minHeight);
        RemoteViews port = render(context, id, HeaderPreferences.read(context, id, false),
                status, minWidth, maxHeight);
        RemoteViews land = render(context, id, HeaderPreferences.read(context, id, true),
                status, maxWidth, minHeight);
        manager.updateAppWidget(id, new RemoteViews(land, port));
    }

    static int layoutFor(int width, int height) {
        if (width >= 400 && height >= 60) return R.layout.autosmart_header_wide;
        if (width < 270 && height >= 88) return R.layout.autosmart_header_stacked;
        return R.layout.autosmart_header_compact;
    }

    private static RemoteViews render(Context context, int id, HeaderPreferences.Style style,
            HeaderStatus status, int width, int height) {
        RemoteViews v = new RemoteViews(context.getPackageName(), layoutFor(width, height));
        int accent;
        switch (style.accent) {
            case 1: accent = Color.WHITE; break;
            case 2: accent = 0xffffc46d; break;
            case 3:
                accent = Utilities.getDynamicAccent(new ContextThemeWrapper(context, R.style.LauncherTheme));
                if (accent == 0) accent = CAR_ACCENT;
                break;
            default: accent = CAR_ACCENT;
        }
        int background = style.background == 1 ? R.drawable.autosmart_header_bg_charcoal
                : style.background == 2 ? R.drawable.autosmart_header_bg_clear
                : R.drawable.autosmart_header_bg_navy;
        v.setInt(R.id.header_root, "setBackgroundResource", background);
        visible(v, R.id.header_logo, style.shows(HeaderPreferences.LOGO));
        visible(v, R.id.header_clock, style.shows(HeaderPreferences.CLOCK));
        visible(v, R.id.header_date, style.shows(HeaderPreferences.DATE));
        visible(v, R.id.header_clock_block, style.shows(HeaderPreferences.CLOCK)
                || style.shows(HeaderPreferences.DATE));
        visible(v, R.id.header_settings, style.shows(HeaderPreferences.SETTINGS));
        visible(v, R.id.header_network, style.shows(HeaderPreferences.NETWORK));
        visible(v, R.id.header_bluetooth, style.shows(HeaderPreferences.BLUETOOTH));
        visible(v, R.id.header_gps, style.shows(HeaderPreferences.GPS));

        v.setTextColor(R.id.header_clock, accent);
        v.setImageViewResource(R.id.header_network, status.network == HeaderStatus.MOBILE
                ? R.drawable.autosmart_header_mobile : R.drawable.autosmart_header_wifi);
        v.setInt(R.id.header_settings, "setColorFilter", UNKNOWN);
        v.setInt(R.id.header_edit, "setColorFilter", accent);
        v.setInt(R.id.header_network, "setColorFilter", stateColor(status.network, accent));
        v.setInt(R.id.header_bluetooth, "setColorFilter", stateColor(status.bluetooth, accent));
        v.setInt(R.id.header_gps, "setColorFilter", stateColor(status.gps, accent));
        v.setContentDescription(R.id.header_network, context.getString(
                status.network == HeaderStatus.MOBILE ? R.string.autosmart_header_mobile_active
                : status.network == HeaderStatus.ON ? R.string.autosmart_header_wifi_active
                : status.network == HeaderStatus.OFF ? R.string.autosmart_header_wifi_inactive
                : R.string.autosmart_header_network));
        v.setContentDescription(R.id.header_bluetooth, context.getString(status.bluetooth == HeaderStatus.ON
                ? R.string.autosmart_header_bluetooth_on : status.bluetooth == HeaderStatus.OFF
                ? R.string.autosmart_header_bluetooth_off : R.string.autosmart_header_bluetooth_unknown));
        v.setContentDescription(R.id.header_gps, context.getString(status.gps == HeaderStatus.ON
                ? R.string.autosmart_header_gps_on : status.gps == HeaderStatus.OFF
                ? R.string.autosmart_header_gps_off : R.string.autosmart_header_gps));
        PendingIntent edit = PendingIntent.getActivity(context, id,
                new Intent(context, HeaderConfigActivity.class)
                        .setAction(AppWidgetManager.ACTION_APPWIDGET_CONFIGURE)
                        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // The edit control is deliberately always available; no widget can become uneditable.
        v.setOnClickPendingIntent(R.id.header_edit, edit);
        v.setOnClickPendingIntent(R.id.header_logo, action(context, id,
                HeaderActionActivity.LAUNCHER_SETTINGS));
        v.setOnClickPendingIntent(R.id.header_settings, action(context, id,
                HeaderActionActivity.LAUNCHER_SETTINGS));
        v.setOnClickPendingIntent(R.id.header_network, action(context, id,
                status.network == HeaderStatus.MOBILE ? HeaderActionActivity.MOBILE : HeaderActionActivity.NETWORK));
        v.setOnClickPendingIntent(R.id.header_bluetooth, action(context, id,
                HeaderActionActivity.BLUETOOTH));
        v.setOnClickPendingIntent(R.id.header_gps, action(context, id, HeaderActionActivity.GPS));
        return v;
    }

    private static void visible(RemoteViews v, int id, boolean show) {
        v.setViewVisibility(id, show ? View.VISIBLE : View.GONE);
    }

    private static int stateColor(int state, int accent) {
        return state == HeaderStatus.UNKNOWN ? UNKNOWN : state == HeaderStatus.OFF ? MUTED : accent;
    }

    private static PendingIntent action(Context context, int id, String action) {
        return PendingIntent.getActivity(context, id,
                new Intent(context, HeaderActionActivity.class).setAction(action),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
