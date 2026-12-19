package com.altabloh.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.app.ApplicationExitInfo;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.util.AtomicFile;
import android.webkit.WebView;
import android.os.Build;
import android.text.format.DateFormat;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;

/** Owner-invoked local view of Java exception and Android self-exit history. No upload. */
final class TablohStartupDiagnostics {
    static final String ACTION = "com.altabloh.app.action.STARTUP_DIAGNOSTICS";

    private static boolean installed;
    private static final String REPORT_FILE = "tabloh-last-java-crash.txt";

    private TablohStartupDiagnostics() {}

    /** Install before Capacitor creates the WebView and registers its Activity lifecycle. */
    static synchronized void install(Activity activity) {
        if (installed) return;
        try {
            final Context app = activity.getApplicationContext();
            final AtomicFile file = reportFile(app);
            final String environment = environment(app);
            final Thread.UncaughtExceptionHandler original = Thread.getDefaultUncaughtExceptionHandler();
            Thread.UncaughtExceptionHandler delegate = original != null ? original : (thread, error) -> {
                android.os.Process.killProcess(android.os.Process.myPid());
                System.exit(10);
            };
            Thread.setDefaultUncaughtExceptionHandler(new TablohJavaCrashCapture(delegate,
                    report -> writeReport(file, report), environment));
            installed = true;
        } catch (Throwable unavailable) {
            // Diagnostics must not cause a new startup crash.
        }
    }

    private static AtomicFile reportFile(Context context) {
        // App-private, excluded from Android backup; only manually copied by the owner.
        return new AtomicFile(new File(context.getNoBackupFilesDir(), REPORT_FILE));
    }

    private static String environment(Context context) {
        String appVersion = "unknown", webViewVersion = "unknown";
        try {
            PackageInfo app = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= 28 ? app.getLongVersionCode() : app.versionCode;
            appVersion = app.versionName + " (" + code + ")";
        } catch (RuntimeException | android.content.pm.PackageManager.NameNotFoundException ignored) {}
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                PackageInfo webView = WebView.getCurrentWebViewPackage();
                if (webView != null) webViewVersion = webView.packageName + " " + webView.versionName;
            } catch (RuntimeException | LinkageError ignored) {}
        }
        return "App: " + appVersion + "\nAndroid API " + Build.VERSION.SDK_INT
                + "\nWebView: " + webViewVersion;
    }

    private static void writeReport(AtomicFile file, String report) throws IOException {
        FileOutputStream stream = null;
        try {
            stream = file.startWrite();
            stream.write(report.getBytes(StandardCharsets.UTF_8));
            stream.flush();
            stream.getFD().sync();
            file.finishWrite(stream);
            stream = null;
        } finally {
            if (stream != null) file.failWrite(stream);
        }
    }

    private static String readReport(Context context, boolean ar) {
        try (FileInputStream input = reportFile(context).openRead();
             ByteArrayOutputStream data = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            final int maxBytes = TablohJavaCrashCapture.MAX_CHARS * 4;
            int count;
            while (data.size() < maxBytes && (count = input.read(buffer, 0,
                    Math.min(buffer.length, maxBytes - data.size()))) != -1) data.write(buffer, 0, count);
            return new String(data.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException | RuntimeException unavailable) {
            return ar ? "مفيش استثناء Java محفوظ من النسخة دي لسه."
                      : "No Java exception has been saved by this build yet.";
        }
    }

    static void show(Activity activity) {
        if (activity.isFinishing() || activity.isDestroyed()) return;
        final boolean ar = activity.getResources().getConfiguration().getLocales()
                .get(0).getLanguage().equals("ar");
        final String title = ar ? "تشخيص إغلاق التطبيق" : "App exit diagnostics";
        final String exitHistory = Build.VERSION.SDK_INT < 30
                ? (ar ? "سجل الخروج محتاج Android 11 أو أحدث."
                      : "Exit history requires Android 11 or later.")
                : history(activity, ar);
        final String report = environment(activity) + "\n\n" + readReport(activity, ar)
                + "\n\n" + exitHistory;
        final String notice = ar ? "التقرير محفوظ محليًا فقط. راجعه قبل مشاركته."
                : "Local report only. Review before sharing.";
        new AlertDialog.Builder(activity)
                .setTitle(title)
                .setMessage(notice + "\n\n" + report)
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
            case 16: return "PACKAGE_UPDATED";
            default: return "ANDROID_REASON_" + reason;
        }
    }
}
