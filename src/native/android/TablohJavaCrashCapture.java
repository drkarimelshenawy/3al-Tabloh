package com.altabloh.app;

import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;

/** Bounded JVM-only crash recorder; delegates the original fatal handler without recovery. */
final class TablohJavaCrashCapture implements Thread.UncaughtExceptionHandler {
    static final int MAX_CHARS = 32 * 1024;
    interface Sink { void save(String report) throws Exception; }

    private final Thread.UncaughtExceptionHandler previous;
    private final Sink sink;
    private final String environment;
    private final AtomicBoolean capturing = new AtomicBoolean();

    TablohJavaCrashCapture(Thread.UncaughtExceptionHandler previous, Sink sink, String environment) {
        this.previous = previous;
        this.sink = sink;
        this.environment = environment;
    }

    @Override public void uncaughtException(Thread thread, Throwable error) {
        try {
            // Concurrent crashes must not write twice or corrupt the first report.
            if (capturing.compareAndSet(false, true)) sink.save(format(thread, error, environment));
        } catch (Throwable captureFailure) {
            // In particular, low-memory/disk-full errors must never replace the original crash.
        } finally {
            if (previous != null) previous.uncaughtException(thread, error);
        }
    }

    static String format(Thread thread, Throwable error, String environment) {
        StringBuilder out = new StringBuilder(4096);
        append(out, "JAVA_CRASH local record\n" + environment + "\nEpoch ms: " +
                System.currentTimeMillis() + "\nThread: " + (thread == null ? "unknown" : thread.getName()) + "\n");
        Set<Throwable> seen = Collections.newSetFromMap(new IdentityHashMap<Throwable, Boolean>());
        Throwable current = error;
        int depth = 0;
        while (current != null && depth < 32 && out.length() < MAX_CHARS - 64) {
            if (!seen.add(current)) {
                append(out, "[Cyclic cause chain]\n");
                break;
            }
            append(out, depth == 0 ? "Exception: " : "Caused by: ");
            append(out, current.getClass().getName());
            String message = current.getMessage();
            if (message != null && !message.isEmpty()) {
                append(out, ": ");
                append(out, message.substring(0, Math.min(message.length(), 2048)));
                if (message.length() > 2048) append(out, " [message truncated]");
            }
            append(out, "\n");
            StackTraceElement[] stack = current.getStackTrace();
            for (int i = 0; i < Math.min(stack.length, 128) && out.length() < MAX_CHARS - 64; i++) {
                append(out, "  at " + stack[i] + "\n");
            }
            if (stack.length > 128) append(out, "  [additional frames truncated]\n");
            Throwable[] suppressed = current.getSuppressed();
            for (int i = 0; i < Math.min(suppressed.length, 8); i++) {
                Throwable s = suppressed[i];
                append(out, "  Suppressed: " + s.getClass().getName() + "\n");
                StackTraceElement[] frames = s.getStackTrace();
                for (int j = 0; j < Math.min(frames.length, 16) && out.length() < MAX_CHARS - 64; j++) {
                    append(out, "    at " + frames[j] + "\n");
                }
            }
            current = current.getCause();
            depth++;
        }
        if (current != null && out.length() < MAX_CHARS) append(out, "[Cause chain or report truncated]\n");
        return out.toString();
    }

    private static void append(StringBuilder out, String value) {
        int remaining = MAX_CHARS - out.length();
        if (remaining > 0) out.append(value, 0, Math.min(value.length(), remaining));
    }
}
