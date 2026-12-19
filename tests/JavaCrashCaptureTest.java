package com.altabloh.app;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.atomic.AtomicInteger;

public final class JavaCrashCaptureTest {
    private static void check(boolean condition, String explanation) {
        if (!condition) throw new AssertionError(explanation);
    }
    public static void main(String[] args) throws Exception {
        if (args.length == 1) {
            Path destination = Path.of(args[0]);
            Thread.setDefaultUncaughtExceptionHandler(new TablohJavaCrashCapture(
                    (thread, error) -> System.exit(17),
                    value -> Files.writeString(destination, value), "Android API 36 fixture"));
            throw new IllegalStateException("uncaught child", new IllegalArgumentException("child cause"));
        }
        Thread thread = Thread.currentThread();
        IllegalArgumentException cause = new IllegalArgumentException("specific Java cause");
        cause.setStackTrace(new StackTraceElement[] {
                new StackTraceElement("com.altabloh.app.Example", "open", "Example.java", 42)
        });
        IllegalStateException failure = new IllegalStateException("outer diagnostic", cause);
        failure.setStackTrace(new StackTraceElement[] {
                new StackTraceElement("com.altabloh.app.MainActivity", "onCreate", "MainActivity.java", 10)
        });
        Path report = Files.createTempFile("tabloh-crash-test", ".txt");
        AtomicInteger delegation = new AtomicInteger();
        try {
            TablohJavaCrashCapture handler = new TablohJavaCrashCapture((t, e) -> {
                check(t == thread && e == failure, "Must delegate the identical crash");
                try {
                    check(Files.readString(report).contains("Example.java:42"), "Persist before delegation");
                } catch (Exception ex) { throw new AssertionError(ex); }
                delegation.incrementAndGet();
            }, value -> Files.writeString(report, value), "Android API 36\nWebView: fixture");
            handler.uncaughtException(thread, failure);
            String captured = Files.readString(report);
            check(captured.contains("java.lang.IllegalStateException: outer diagnostic"), "Outer exception");
            check(captured.contains("Caused by: java.lang.IllegalArgumentException: specific Java cause"), "Cause chain");
            check(captured.contains("MainActivity.java:10") && captured.contains("Example.java:42"), "File and line");
            check(captured.contains("Android API 36") && captured.contains("WebView: fixture"), "Environment");
            handler.uncaughtException(thread, failure);
            check(Files.readString(report).equals(captured) && delegation.get() == 2,
                    "Do not overwrite first crash in the same process; always delegate");
            AtomicInteger onFailure = new AtomicInteger();
            new TablohJavaCrashCapture((t,e) -> onFailure.incrementAndGet(),
                    text -> { throw new java.io.IOException("disk full"); }, "fixture")
                    .uncaughtException(thread, failure);
            check(onFailure.get() == 1, "Disk failure cannot suppress original handler");
            Throwable deep = new RuntimeException("a".repeat(100000));
            for (int i = 0; i < 100; i++) deep = new RuntimeException("b".repeat(4096), deep);
            String bounded = TablohJavaCrashCapture.format(thread, deep, "fixture");
            check(bounded.length() <= TablohJavaCrashCapture.MAX_CHARS, "Bounded report");
            System.out.println("PASS: local Java crash capture, chained causes, line numbers, delegation, failure and limits");
        } finally { Files.deleteIfExists(report); }
    }
}
