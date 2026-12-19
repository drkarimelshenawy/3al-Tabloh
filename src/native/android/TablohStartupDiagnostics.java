package com.altabloh.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.app.ApplicationExitInfo;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.os.Build;
import android.text.format.DateFormat;

import java.util.Date;
import java.util.List;

/** Owner-invoked local view of this app's Android exit history. No trace or upload. */
final class TablohStartupDiagnostics {
    static final String ACTION = "com.altabloh.app.action.STARTUP_DIAGNOSTICS";

    private TablohStartupDiagnostics() {}

    static void show(Activity activity) {
        if (activity.isFinishing() || activity.isDestroyed()) return;
        final boolean ar = activity.getResources().getConfiguration().getLocales()
                .get(0).getLanguage().equals("ar");
        final String title = ar ? "تشخيص إغلاق التطبيق" : "App exit diagnostics";
        final String report = Build.VERSION.SDK_INT < 30
                ? (ar ? "سجل الخروج محتاج Android 11 أو أحدث."
                      : "Exit history requires Android 11 or later.")
                : history(activity, ar);
        new AlertDialog.Builder(activity)
                .setTitle(title)
                .setMessage(report)
                .setNegativeButton(android.R.string.cancel, null)
                .setPositiveButton(ar ? "نسخ التقرير" : "Copy report", (dialog, which) -> {
                    ClipboardManager clipboard = activity.getSystemService(ClipboardManager.class);
                    if (clipboard != null) clipboard.setPrimaryClip(ClipData.newPlainText(title, report));
                })
                .show();
    }

    @android.annotation.TargetApi(30)
    private static String history(Activity activity, boolean ar) {
        try {
            ActivityManager manager = activity.getSystemService(ActivityManager.class);
            if (manager != null) {
                // Explicit self scope. Never read descriptions, traces, paths, or other packages.
                List<ApplicationExitInfo> entries =
                        manager.getHistoricalProcessExitReasons(activity.getPackageName(), 0, 12);
                StringBuilder out = new StringBuilder("Android API ")
                        .append(Build.VERSION.SDK_INT);
                int shown = 0;
                for (ApplicationExitInfo exit : entries) {
                    if (exit == null || shown >= 8) continue;
                    String name = exit.getProcessName();
                    if (!activity.getPackageName().equals(name)) continue;
                    out.append('\n').append(DateFormat.format("yyyy-MM-dd HH:mm:ss",
                            new Date(exit.getTimestamp()))).append("  ")
                            .append(reason(exit.getReason()));
                    shown++;
                }
                if (shown > 0) return out.toString();
                return ar ? "أندرويد ما سجّلش خروج لعملية التطبيق الرئيسية."
                          : "Android recorded no exit for the app's main process.";
            }
        } catch (RuntimeException unavailable) {
            // Do not display system exception messages: they may contain device details.
        }
        return ar ? "سجل الخروج غير متاح على الجهاز ده."
                  : "Exit history is unavailable on this device.";
    }

    @android.annotation.TargetApi(30)
    private static String reason(int reason) {
        switch (reason) {
            case ApplicationExitInfo.REASON_CRASH: return "JAVA_CRASH";
            case ApplicationExitInfo.REASON_CRASH_NATIVE: return "NATIVE_CRASH";
            case ApplicationExitInfo.REASON_ANR: return "ANR";
            case ApplicationExitInfo.REASON_LOW_MEMORY: return "LOW_MEMORY";
            case ApplicationExitInfo.REASON_SIGNALED: return "OS_SIGNAL";
            case ApplicationExitInfo.REASON_EXIT_SELF: return "SELF_EXIT";
            case ApplicationExitInfo.REASON_USER_REQUESTED: return "USER_REQUESTED";
            case ApplicationExitInfo.REASON_USER_STOPPED: return "USER_STOPPED";
            default: return "ANDROID_REASON_" + reason;
        }
    }
}
