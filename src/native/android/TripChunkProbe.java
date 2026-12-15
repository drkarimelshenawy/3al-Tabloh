package com.altabloh.app;

import java.util.List;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.*;

/** Bounded parallel checks of immutable download chunks; fail closed. */
final class TripChunkProbe {
    private TripChunkProbe() {}

    static Callable<Boolean> head(URL url, long expectedBytes) {
        return () -> {
            if (expectedBytes <= 0 || expectedBytes > 2L * 1024 * 1024) return false;
            HttpURLConnection connection = (HttpURLConnection) url.openConnection();
            connection.setRequestMethod("HEAD");
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setRequestProperty("Accept-Encoding", "identity");
            connection.setConnectTimeout(5000);
            connection.setReadTimeout(5000);
            try {
                int status = connection.getResponseCode();
                String encoding = connection.getHeaderField("Content-Encoding");
                return status == 200 && connection.getContentLengthLong() == expectedBytes
                    && (encoding == null || "identity".equalsIgnoreCase(encoding));
            } finally { connection.disconnect(); }
        };
    }

    static boolean all(List<Callable<Boolean>> checks, int workers, long timeoutMillis) {
        if (checks == null || checks.isEmpty() || checks.size() > 2048 || workers < 1 || workers > 8
                || timeoutMillis <= 0 || timeoutMillis > 60000) return false;
        final long deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(timeoutMillis);
        ExecutorService pool = Executors.newFixedThreadPool(Math.min(workers, checks.size()), task -> {
            Thread thread = new Thread(task, "tabloh-chunk-probe");
            thread.setDaemon(true);
            return thread;
        });
        try {
            CompletionService<Boolean> done = new ExecutorCompletionService<>(pool);
            for (Callable<Boolean> check : checks) {
                if (check == null) return false;
                done.submit(check);
            }
            for (int i = 0; i < checks.size(); i++) {
                long remaining = deadline - System.nanoTime();
                if (remaining <= 0) return false;
                Future<Boolean> result = done.poll(remaining, TimeUnit.NANOSECONDS);
                if (result == null || !Boolean.TRUE.equals(result.get())) return false;
            }
            return true;
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return false;
        } catch (ExecutionException | RejectedExecutionException error) {
            return false;
        } finally {
            pool.shutdownNow();
        }
    }
}
