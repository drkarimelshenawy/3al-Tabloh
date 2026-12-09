package com.altabloh.app;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.GZIPInputStream;
import org.json.JSONArray;
import org.json.JSONObject;

/** The immutable, app-private Cairo–Suez map and graph become visible together. */
final class TripPackageStore {
    static final String ID = "cairo-suez-balanced-v1";
    static final long GRAPH_BYTES = 130191360L;
    static final String[] PROFILES = {"economy", "balanced", "extended"};
    private static final int CHUNK_BYTES = 2 * 1024 * 1024;
    private final Context context;
    private final JSONObject manifest;
    private final File stage;
    final File installed;

    TripPackageStore(Context context) throws Exception {
        this.context = context.getApplicationContext();
        manifest = new JSONObject(asset(context, "tabloh-trip/manifest.json"));
        File root = new File(context.getNoBackupFilesDir(), "navigation-packages");
        installed = new File(root, ID);
        stage = new File(root, ID + ".partial");
    }

    static String asset(Context context, String name) throws IOException {
        try (InputStream in = context.getAssets().open(name);
             ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) != -1;) bytes.write(buf, 0, n);
            return bytes.toString("UTF-8");
        }
    }

    private static String mapName(String profile) {
        return "balanced".equals(profile) ? "map.pmtiles" : "map-" + profile + ".pmtiles";
    }

    static File mapFile(Context context) {
        File root = new File(context.getNoBackupFilesDir(), "navigation-packages/" + ID);
        for (int i = PROFILES.length - 1; i >= 0; i--) {
            File map = new File(root, mapName(PROFILES[i]));
            if (map.isFile()) return map;
        }
        return new File(root, "map.pmtiles");
    }

    JSONObject metadata(String profile) {
        return manifest.optJSONObject("maps").optJSONObject(profile);
    }

    private boolean graphInstalled() {
        return new File(installed, "routing.tar").length() == GRAPH_BYTES;
    }

    boolean ready(String profile) {
        JSONObject map = metadata(profile);
        return map != null && graphInstalled()
            && new File(installed, mapName(profile)).length() == map.optLong("bytes");
    }

    boolean ready() {
        for (String profile : PROFILES) if (ready(profile)) return true;
        return false;
    }

    long installedBytes() {
        long bytes = graphInstalled() ? GRAPH_BYTES : 0L;
        for (String profile : PROFILES) bytes += new File(installed, mapName(profile)).length();
        return bytes;
    }

    long total(String profile) {
        return metadata(profile).optLong("bytes") + manifest.optJSONObject("graph").optLong("bytes");
    }

    long received(String profile) {
        long graph = graphInstalled() ? manifest.optJSONObject("graph").optLong("bytes") : new File(stage, "routing.tar.gz").length();
        long map = ready(profile) ? metadata(profile).optLong("bytes") : new File(stage, mapName(profile)).length();
        return graph + map;
    }

    private static String digest(MessageDigest digest) {
        StringBuilder out = new StringBuilder(64);
        for (byte b : digest.digest()) out.append(String.format(Locale.ROOT, "%02x", b & 255));
        return out.toString();
    }

    private static void checkPause(AtomicBoolean paused) throws IOException {
        if (paused.get() || Thread.currentThread().isInterrupted()) throw new IOException("trip-download-paused");
    }

    private URL endpoint(String name) throws Exception {
        String base = asset(context, "tabloh-trip/endpoint.txt").trim();
        URL url = new URL(base + "/" + ID + "/" + name);
        boolean debugLoopback = (context.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0
            && "http".equals(url.getProtocol()) && "127.0.0.1".equals(url.getHost());
        if (!"https".equals(url.getProtocol()) && !debugLoopback) throw new IOException("invalid-trip-host");
        return url;
    }

    private HttpURLConnection connect(URL url, boolean wifiOnly) throws IOException {
        if (!wifiOnly) return (HttpURLConnection) url.openConnection();
        ConnectivityManager manager = context.getSystemService(ConnectivityManager.class);
        Network network = manager == null ? null : manager.getActiveNetwork();
        NetworkCapabilities caps = network == null ? null : manager.getNetworkCapabilities(network);
        if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)) {
            return (HttpURLConnection) network.openConnection(url);
        }
        throw new IOException("trip-wifi-unavailable");
    }

    private byte[] fetchChunk(JSONObject entry, AtomicBoolean paused, boolean wifiOnly) throws Exception {
        int size = entry.getInt("bytes");
        if (size <= 0 || size > CHUNK_BYTES) throw new IOException("invalid-trip-chunk");
        HttpURLConnection connection = connect(endpoint(entry.getString("file")), wifiOnly);
        connection.setConnectTimeout(10000);
        connection.setReadTimeout(10000);
        connection.setInstanceFollowRedirects(false);
        connection.setUseCaches(false);
        connection.setRequestProperty("Accept-Encoding", "identity");
        try {
            if (connection.getResponseCode() != 200) throw new IOException("trip-download-unavailable");
            byte[] bytes = new byte[size];
            try (InputStream input = connection.getInputStream()) {
                int offset = 0;
                while (offset < size) {
                    checkPause(paused);
                    int count = input.read(bytes, offset, Math.min(65536, size - offset));
                    if (count < 0) throw new EOFException("incomplete-trip-chunk");
                    offset += count;
                }
                if (input.read() != -1) throw new IOException("oversized-trip-chunk");
            }
            MessageDigest hash = MessageDigest.getInstance("SHA-256");
            hash.update(bytes);
            if (!digest(hash).equals(entry.getString("sha256"))) throw new IOException("trip-checksum");
            return bytes;
        } finally { connection.disconnect(); }
    }

    private void transfer(JSONObject file, AtomicBoolean paused, boolean wifiOnly) throws Exception {
        String name = file.getString("name");
        JSONArray chunks = manifest.getJSONArray("chunks");
        MessageDigest whole = MessageDigest.getInstance("SHA-256");
        try (RandomAccessFile output = new RandomAccessFile(new File(stage, name), "rw")) {
            long offset = 0;
            for (int i = 0; i < chunks.length(); i++) {
                JSONObject entry = chunks.getJSONObject(i);
                if (!name.equals(entry.getString("source"))) continue;
                checkPause(paused);
                int size = entry.getInt("bytes");
                byte[] bytes = null;
                if (output.length() >= offset + size) {
                    bytes = new byte[size];
                    output.seek(offset);
                    output.readFully(bytes);
                    MessageDigest hash = MessageDigest.getInstance("SHA-256");
                    hash.update(bytes);
                    if (!digest(hash).equals(entry.getString("sha256"))) bytes = null;
                }
                if (bytes == null) {
                    output.setLength(offset);
                    bytes = fetchChunk(entry, paused, wifiOnly);
                    checkPause(paused);
                    output.seek(offset);
                    output.write(bytes);
                    output.getFD().sync();
                }
                whole.update(bytes);
                offset += size;
            }
            output.setLength(offset);
            if (offset != file.getLong("bytes") || !digest(whole).equals(file.getString("sha256"))) {
                throw new IOException("invalid-trip-file");
            }
        }
    }

    private void expandGraph(File destination, AtomicBoolean paused) throws Exception {
        MessageDigest hash = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new GZIPInputStream(new FileInputStream(new File(stage,"routing.tar.gz")),65536);
             FileOutputStream out = new FileOutputStream(destination)) {
            byte[] buffer = new byte[65536];
            long total = 0;
            for (int n; (n = in.read(buffer)) != -1;) {
                checkPause(paused);
                total += n;
                if (total > GRAPH_BYTES) throw new IOException("invalid-trip-graph-size");
                out.write(buffer,0,n);
                hash.update(buffer,0,n);
            }
            if (total != GRAPH_BYTES || !digest(hash).equals(manifest.getJSONObject("graph").getString("installedSha256"))) {
                throw new IOException("invalid-trip-graph");
            }
            out.getFD().sync();
        }
    }

    void install(String profile, AtomicBoolean paused, boolean wifiOnly) throws Exception {
        synchronized (TripPackageStore.class) {
            JSONObject map = metadata(profile);
            if (map == null) throw new IOException("invalid-trip-profile");
            if (ready(profile)) return;
            if (!stage.isDirectory() && !stage.mkdirs()) throw new IOException("trip-storage-unavailable");
            File build = new File(stage, "install");
            if (!build.isDirectory() && !build.mkdirs()) throw new IOException("trip-storage-unavailable");
            File expanded = new File(build, "routing.tar");
            if (expanded.exists() && !expanded.delete()) throw new IOException("trip-storage-unavailable");
            // A prior process may have stopped between the two first-install renames.
            for (String other : PROFILES) {
                File orphan = new File(build, mapName(other));
                if (orphan.exists() && !orphan.renameTo(new File(stage, mapName(other)))) {
                    throw new IOException("trip-storage-unavailable");
                }
            }
            boolean reuseGraph = graphInstalled();
            long required = (reuseGraph ? 0L : GRAPH_BYTES) + Math.max(0L, total(profile) - received(profile)) + 8L * 1024 * 1024;
            if (stage.getUsableSpace() < required) throw new IOException("insufficient-trip-storage");
            transfer(map, paused, wifiOnly);
            File stagedMap = new File(stage, mapName(profile));
            if (reuseGraph) {
                checkPause(paused);
                if (!stagedMap.renameTo(new File(installed, mapName(profile)))) throw new IOException("trip-install-failed");
                build.delete();
            } else {
                transfer(manifest.getJSONObject("graph"), paused, wifiOnly);
                try {
                    expandGraph(expanded, paused);
                    checkPause(paused);
                    if (!stagedMap.renameTo(new File(build, mapName(profile))) || !build.renameTo(installed)) {
                        throw new IOException("trip-install-failed");
                    }
                } finally {
                    if (expanded.isFile()) expanded.delete();
                }
                new File(stage, "routing.tar.gz").delete();
            }
            stage.delete();
        }
    }

    void remove() throws IOException {
        synchronized (TripPackageStore.class) {
            File removed = new File(installed.getParentFile(), ID + ".removed");
            removeDirectory(removed);
            if (installed.exists() && !installed.renameTo(removed)) throw new IOException("trip-storage-unavailable");
            removeDirectory(removed);
            removeDirectory(stage);
        }
    }

    private static void removeDirectory(File directory) throws IOException {
        File[] entries = directory.listFiles();
        if (entries != null) for (File entry : entries) {
            if (entry.isDirectory()) removeDirectory(entry);
            else if (!entry.delete()) throw new IOException("trip-storage-unavailable");
        }
        if (directory.exists() && !directory.delete()) throw new IOException("trip-storage-unavailable");
    }
}
