"""Patch only the generated MainActivity for one debug build, never the shipped source."""
from pathlib import Path

path = Path("android/app/src/main/java/com/altabloh/app/MainActivity.java")
source = path.read_text()
marker = "        final String action = intent.getAction();"
assert source.count(marker) == 1, "Unknown MainActivity dispatch"
hook = '''
        if ("com.altabloh.app.action.QA_FORCE_JAVA_CRASH".equals(action)) {
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
                throw new IllegalStateException("TABLOH_QA_OUTER",
                        new IllegalArgumentException("TABLOH_QA_INNER"));
            }, 1000);
            return;
        }
        if ("com.altabloh.app.action.QA_VERIFY_CRASH_CLIPBOARD".equals(action)) {
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
                android.content.ClipboardManager manager = getSystemService(android.content.ClipboardManager.class);
                android.content.ClipData clip = manager == null ? null : manager.getPrimaryClip();
                String copied = clip == null || clip.getItemCount() == 0 ? "" :
                        String.valueOf(clip.getItemAt(0).coerceToText(this));
                try {
                    java.io.File saved = new java.io.File(getNoBackupFilesDir(), "tabloh-last-java-crash.txt");
                    String actual = new String(java.nio.file.Files.readAllBytes(saved.toPath()),
                            java.nio.charset.StandardCharsets.UTF_8);
                    if (copied.contains(actual) && copied.contains("TABLOH_QA_OUTER") &&
                            copied.contains("TABLOH_QA_INNER") && copied.contains("MainActivity.java:")) {
                        android.util.Log.i("TablohCrashQA", "TABLOH_QA_CLIPBOARD_OK");
                    } else android.util.Log.e("TablohCrashQA", "TABLOH_QA_CLIPBOARD_MISMATCH");
                } catch (Exception error) {
                    android.util.Log.e("TablohCrashQA", "TABLOH_QA_CLIPBOARD_READ_FAILED");
                }
            }, 1800);
            return;
        }
'''
assert "QA_FORCE_JAVA_CRASH" not in source
path.write_text(source.replace(marker, marker + hook))
