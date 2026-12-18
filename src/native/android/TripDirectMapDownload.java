package com.altabloh.app;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.atomic.AtomicBoolean;

/** Streams a pinned, immutable PMTiles file; a partial file is never installed. */
final class TripDirectMapDownload {
    static final long MAX_BYTES = 25L * 1024 * 1024;
    private TripDirectMapDownload() {}
    interface ConnectionFactory { HttpURLConnection open(URL url) throws IOException; }

    static boolean valid(long size, String sha) {
        return size >= 127 && size <= MAX_BYTES && sha != null && sha.matches("[a-f0-9]{64}");
    }
    private static boolean identity(HttpURLConnection c) {
        String encoding = c.getHeaderField("Content-Encoding");
        return encoding == null || "identity".equalsIgnoreCase(encoding);
    }
    private static void prepare(HttpURLConnection c) {
        c.setConnectTimeout(10000);
        c.setReadTimeout(10000);
        c.setInstanceFollowRedirects(false);
        c.setUseCaches(false);
        c.setRequestProperty("Accept-Encoding", "identity");
    }
    static boolean published(URL url, long size) throws IOException {
        if (size < 127 || size > MAX_BYTES) return false;
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        try {
            prepare(c);
            c.setRequestMethod("HEAD");
            return c.getResponseCode() == 200 && identity(c) && c.getContentLengthLong() == size;
        } finally { c.disconnect(); }
    }
    private static void pause(AtomicBoolean paused) throws IOException {
        if (paused.get() || Thread.currentThread().isInterrupted()) throw new IOException("trip-download-paused");
    }
    private static boolean matches(File file, long size, String sha, AtomicBoolean paused) throws Exception {
        if (!file.isFile() || file.length() != size) return false;
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) != -1;) { pause(paused); digest.update(buffer, 0, n); }
        }
        byte[] actual = digest.digest();
        for (int i = 0; i < actual.length; i++) {
            if ((actual[i] & 255) != Integer.parseInt(sha.substring(i * 2, i * 2 + 2), 16)) return false;
        }
        return true;
    }
    private static void reset(File file) throws IOException {
        try (RandomAccessFile out = new RandomAccessFile(file, "rw")) { out.setLength(0); out.getFD().sync(); }
    }
    static void transfer(URL url, File partial, long size, String sha, AtomicBoolean paused,
                         ConnectionFactory factory) throws Exception {
        if (!valid(size, sha)) throw new IOException("invalid-trip-direct-map");
        pause(paused);
        if (partial.exists() && !partial.isFile()) throw new IOException("trip-storage-unavailable");
        if (partial.length() == size && matches(partial, size, sha, paused)) return;
        if (partial.length() >= size) reset(partial);
        // At most one clean retry if a resumed prefix belongs to a damaged/stale file.
        for (int attempt = 0; attempt < 2; attempt++) {
            long offset = partial.length();
            pause(paused);
            HttpURLConnection c = factory.open(url);
            try {
                prepare(c);
                if (offset > 0) c.setRequestProperty("Range", "bytes=" + offset + "-");
                int status = c.getResponseCode();
                if (!identity(c)) throw new IOException("invalid-trip-content-encoding");
                long start;
                if (status == 206 && offset > 0) {
                    String expected = "bytes " + offset + "-" + (size - 1) + "/" + size;
                    if (!expected.equals(c.getHeaderField("Content-Range"))) throw new IOException("invalid-trip-range");
                    start = offset;
                } else if (status == 200) {
                    start = 0; // Range unsupported: restart, never append a full response.
                } else throw TripDataInstaller.httpFailure(status,"trip-download-unavailable");
                long declared = c.getContentLengthLong();
                if (declared >= 0 && declared != size - start) throw new IOException("invalid-trip-size");
                try (InputStream input = c.getInputStream(); RandomAccessFile output = new RandomAccessFile(partial, "rw")) {
                    output.setLength(start);
                    output.seek(start);
                    byte[] buffer = new byte[65536];
                    long position = start;
                    try {
                        while (position < size) {
                            pause(paused);
                            int n = input.read(buffer, 0, (int) Math.min(buffer.length, size - position));
                            if (n < 0) throw new EOFException("incomplete-trip-map");
                            if (n == 0) continue;
                            output.write(buffer, 0, n);
                            position += n;
                        }
                        pause(paused);
                        if (input.read() != -1) { output.setLength(0); throw new IOException("oversized-trip-map"); }
                    } finally { output.getFD().sync(); }
                }
            } finally { c.disconnect(); }
            if (matches(partial, size, sha, paused)) return;
            reset(partial);
            if (offset == 0 || attempt == 1) throw new IOException("trip-checksum");
        }
        throw new IOException("trip-checksum");
    }
}
