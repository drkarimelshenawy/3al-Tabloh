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

/** Immutable, app-private downloaded map and graph become visible together. */
final class TripPackageStore {
    static final String ID = "cairo-suez-balanced-v1";
    static final String[] PROFILES = {"economy", "balanced", "extended"};
    private static final int CHUNK_BYTES = 2 * 1024 * 1024;
    private final Context context;
    private final JSONObject manifest;
    final String id;
    final String name;
    final boolean mapOnly;
    private final long graphBytes;
    private final File stage;
    final File installed;

    TripPackageStore(Context context, String id) throws Exception {
        if (!validId(id)) throw new IOException("invalid-trip-id");
        this.context = context.getApplicationContext();
        this.id = id;
        manifest = new JSONObject(asset(context, ID.equals(id) ? "tabloh-trip/manifest.json" :
            "tabloh-trip/manifests/" + id + ".json"));
        if (!id.equals(manifest.getString("id"))) throw new IOException("invalid-trip-id");
        name = manifest.getString("name");
        mapOnly = manifest.optBoolean("mapOnly",false);
        if (mapOnly && (manifest.has("graph") || manifest.getJSONObject("maps").length()!=1 || metadata("balanced")==null))
            throw new IOException("invalid-map-only-package");
        if (mapOnly && metadata("balanced").has("directFile")) {
            JSONObject map = metadata("balanced");
            String remote = map.getString("directFile");
            if (!remote.matches("eg-[a-z0-9]{1,4}\\.pmtiles")
                    || !id.startsWith(remote.substring(0,remote.length()-8)+"-map-")
                    || !mapName("balanced").equals(map.getString("name"))
                    || !TripDirectMapDownload.valid(map.getLong("bytes"),map.getString("sha256")))
                throw new IOException("invalid-trip-direct-map");
        }
        graphBytes = mapOnly ? 0 : manifest.getJSONObject("graph").getLong("installedBytes");
        if (!mapOnly && (graphBytes <= 0 || graphBytes > 1000L * 1024 * 1024)) throw new IOException("invalid-trip-graph-size");
        File root = new File(context.getNoBackupFilesDir(), "navigation-packages");
        installed = new File(root, id);
        stage = new File(root, id + ".partial");
    }

    static boolean validId(String id) {
        return id != null && id.matches("[a-z0-9][a-z0-9-]{0,63}");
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

    static File mapFile(Context context, String id, String profile) {
        File root = new File(context.getNoBackupFilesDir(), "navigation-packages");
        File unavailable = new File(root, ".unavailable");
        if (!validId(id)) return unavailable;
        try {
            TripPackageStore store = new TripPackageStore(context, id);
            if (profile != null && !profile.isEmpty()) {
                return (store.mapOnly ? store.mapInstalled(profile) : store.ready(profile)) ? new File(store.installed, mapName(profile)) : unavailable;
            }
            for (int i = PROFILES.length - 1; i >= 0; i--) {
                if (store.mapOnly ? store.mapInstalled(PROFILES[i]) : store.ready(PROFILES[i])) return new File(store.installed, mapName(PROFILES[i]));
            }
        } catch (Exception ignored) {}
        return unavailable;
    }

    JSONObject metadata(String profile) {
        return manifest.optJSONObject("maps").optJSONObject(profile);
    }

    String updated() {
        return manifest.optString("updated", ID.equals(id) ? "2026-12-09" : "");
    }

    boolean graphInstalled() {
        if (mapOnly) return false;
        File graph = new File(installed, "routing.tar");
        return graph.isFile() && graph.length() == graphBytes;
    }

    boolean mapInstalled(String profile) {
        JSONObject map = metadata(profile);
        File archive = new File(installed, mapName(profile));
        return map != null && archive.isFile() && archive.length() == map.optLong("bytes");
    }

    boolean ready(String profile) {
        return graphInstalled() && mapInstalled(profile);
    }

    boolean ready() {
        for (String profile : PROFILES) if (ready(profile)) return true;
        return false;
    }

    // Count only catalogued store files; report bytes separately from completeness.
    long storedMapBytes() {
        long bytes = 0;
        for (String profile : PROFILES) bytes += storedFileBytes(new File(installed, mapName(profile)));
        return bytes;
    }

    long storedGraphBytes() {
        return storedFileBytes(new File(installed, "routing.tar"));
    }

    private static long storedFileBytes(File file) {
        try {
            File parent = file.getParentFile().getCanonicalFile();
            if (!new File(parent, file.getName()).equals(file.getCanonicalFile())) return 0;
            return file.isFile() ? file.length() : 0;
        } catch (IOException | SecurityException ignored) {
            return 0;
        }
    }

    long installedBytes() {
        long bytes = new File(installed, "routing.tar").length();
        for (String profile : PROFILES) bytes += new File(installed, mapName(profile)).length();
        return bytes;
    }

    long total(String profile) {
        return metadata(profile).optLong("bytes") + (mapOnly ? 0 : manifest.optJSONObject("graph").optLong("bytes"));
    }

    private long stagedBytes(String file, long expected) {
        return Math.max(0, Math.min(expected, new File(stage, file).length()));
    }

    long partialBytes(String profile) {
        return (mapOnly || graphInstalled() ? 0 : stagedBytes("routing.tar.gz", manifest.optJSONObject("graph").optLong("bytes")))
            + stagedBytes(mapName(profile), metadata(profile).optLong("bytes"));
    }

    long storedPartialBytes() {
        long bytes = storedFileBytes(new File(stage, "routing.tar.gz"));
        File build = new File(stage, "install");
        bytes += storedFileBytes(new File(build, "routing.tar"));
        for (String profile : PROFILES) {
            bytes += storedFileBytes(new File(stage, mapName(profile)));
            bytes += storedFileBytes(new File(build, mapName(profile)));
        }
        return bytes;
    }

    long received(String profile) {
        if (mapOnly ? mapInstalled(profile) : ready(profile)) return total(profile);
        long shared = graphInstalled() ? manifest.optJSONObject("graph").optLong("bytes") : 0;
        return Math.min(total(profile), shared + partialBytes(profile));
    }

    long requiredBytes(String profile) {
        if (mapOnly ? mapInstalled(profile) : ready(profile)) return 0;
        return (graphInstalled() ? 0 : graphBytes) + Math.max(0L, total(profile) - received(profile)) + 8L * 1024 * 1024;
    }

    long usableBytes() {
        File root = installed.getParentFile();
        return (root.isDirectory() ? root : root.getParentFile()).getUsableSpace();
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
        String base = asset(context, mapOnly ? "tabloh-trip/maps-endpoint.txt" : "tabloh-trip/endpoint.txt").trim();
        if (name == null || !name.matches("[a-z0-9][a-z0-9.-]{0,95}") || name.contains(".."))
            throw new IOException("invalid-trip-file");
        boolean direct = mapOnly && name.equals(metadata("balanced").optString("directFile",""));
        URL url = new URL(base + (direct ? "/" : "/" + id + "/") + name);
        boolean debugLoopback = (context.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0
            && "http".equals(url.getProtocol()) && "127.0.0.1".equals(url.getHost());
        if (!"https".equals(url.getProtocol()) && !debugLoopback) throw new IOException("invalid-trip-host");
        return url;
    }

    private HttpURLConnection connect(URL url, boolean wifiOnly) throws IOException {
        return connect(context,url,wifiOnly);
    }

    static HttpURLConnection connect(Context context, URL url, boolean wifiOnly) throws IOException {
        if (!wifiOnly) return (HttpURLConnection) url.openConnection();
        Network network = wifiNetwork(context);
        if (network == null) throw new IOException("trip-wifi-unavailable");
        return (HttpURLConnection) network.openConnection(url);
    }

    static boolean hasWifi(Context context) { return wifiNetwork(context) != null; }

    private static Network wifiNetwork(Context context) {
        ConnectivityManager manager = context.getSystemService(ConnectivityManager.class);
        Network network = manager == null ? null : manager.getActiveNetwork();
        NetworkCapabilities caps = network == null ? null : manager.getNetworkCapabilities(network);
        return caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) ? network : null;
    }

    boolean published(String profile) throws Exception {
        JSONObject map = metadata(profile);
        if (map == null) return false;
        if (mapOnly && map.has("directFile"))
            return TripDirectMapDownload.published(endpoint(map.getString("directFile")),map.getLong("bytes"));
        JSONObject graph = mapOnly ? null : manifest.getJSONObject("graph");
        boolean needGraph = graph != null && !graphInstalled();
        String mapName = map.getString("name"), graphName = needGraph ? graph.getString("name") : "";
        long expectedMap = map.getLong("bytes"), expectedGraph = needGraph ? graph.getLong("bytes") : 0;
        if (expectedMap <= 0 || (needGraph && expectedGraph <= 0)) return false;
        JSONArray chunks = manifest.getJSONArray("chunks");
        java.util.ArrayList<java.util.concurrent.Callable<Boolean>> checks = new java.util.ArrayList<>();
        java.util.HashSet<String> seen = new java.util.HashSet<>();
        long mapTotal = 0, graphTotal = 0;
        for (int i = 0; i < chunks.length(); i++) {
            JSONObject chunk = chunks.getJSONObject(i);
            String source = chunk.getString("source");
            boolean isMap = mapName.equals(source);
            if (!isMap && !(needGraph && graphName.equals(source))) continue;
            int size = chunk.getInt("bytes");
            String name = chunk.getString("file");
            if (size <= 0 || size > CHUNK_BYTES || !seen.add(name) || checks.size() >= 2048
                    || !chunk.getString("sha256").matches("[a-f0-9]{64}")) return false;
            if (isMap) mapTotal = Math.addExact(mapTotal, size);
            else graphTotal = Math.addExact(graphTotal, size);
            if (mapTotal > expectedMap || graphTotal > expectedGraph) return false;
            checks.add(TripChunkProbe.head(endpoint(name), size));
        }
        if (mapTotal != expectedMap || graphTotal != expectedGraph) return false;
        return TripChunkProbe.all(checks, 8, 45000);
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
            int status = connection.getResponseCode();
            if (status != 200) throw TripDataInstaller.httpFailure(status, "trip-download-unavailable");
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
        if (mapOnly && file.has("directFile")) {
            if (!mapName("balanced").equals(name)) throw new IOException("invalid-trip-direct-map");
            TripDirectMapDownload.transfer(endpoint(file.getString("directFile")),new File(stage,name),
                file.getLong("bytes"),file.getString("sha256"),paused,url -> connect(url,wifiOnly));
            return;
        }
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
                if (total > graphBytes) throw new IOException("invalid-trip-graph-size");
                out.write(buffer,0,n);
                hash.update(buffer,0,n);
            }
            if (total != graphBytes || !digest(hash).equals(manifest.getJSONObject("graph").getString("installedSha256"))) {
                throw new IOException("invalid-trip-graph");
            }
            out.getFD().sync();
        }
    }

    void install(String profile, AtomicBoolean paused, boolean wifiOnly) throws Exception {
        synchronized (TripPackageStore.class) {
            JSONObject map = metadata(profile);
            if (map == null) throw new IOException("invalid-trip-profile");
            if (mapOnly ? mapInstalled(profile) : ready(profile)) return;
            if (!stage.isDirectory() && !stage.mkdirs()) throw new IOException("trip-storage-unavailable");
            if (mapOnly) {
                if (stage.getUsableSpace() < requiredBytes(profile)) throw new IOException("insufficient-trip-storage");
                transfer(map, paused, wifiOnly);
                checkPause(paused);
                if (!installed.isDirectory() && !installed.mkdirs()) throw new IOException("trip-storage-unavailable");
                if (!new File(stage,mapName(profile)).renameTo(new File(installed,mapName(profile))))
                    throw new IOException("trip-install-failed");
                stage.delete();
                return;
            }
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
            if (stage.getUsableSpace() < requiredBytes(profile)) throw new IOException("insufficient-trip-storage");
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
                    if (installed.isDirectory()) {
                        // Repair an existing installation in place only after both
                        // replacement files are verified. Keep any other profiles.
                        // A crash between renames still leaves ready() false until
                        // the verified graph is present.
                        if (!stagedMap.renameTo(new File(installed, mapName(profile)))
                            || !expanded.renameTo(new File(installed, "routing.tar"))) {
                            throw new IOException("trip-install-failed");
                        }
                    } else if (!stagedMap.renameTo(new File(build, mapName(profile))) || !build.renameTo(installed)) {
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

    // Only the exact catalogued staging files can be discarded. Never recurse,
    // enumerate arbitrary paths, delete installed maps, or touch vehicle data.
    long discardPartial(long expectedBytes) throws IOException {
        synchronized (TripPackageStore.class) {
            File canonicalRoot = installed.getParentFile().getCanonicalFile();
            if (!stage.getCanonicalFile().equals(new File(canonicalRoot, id + ".partial")))
                throw new IOException("trip-partial-unsafe");
            File build = new File(stage, "install");
            if (!build.getCanonicalFile().equals(new File(stage.getCanonicalFile(), "install")))
                throw new IOException("trip-partial-unsafe");
            java.util.ArrayList<File> candidates = new java.util.ArrayList<>();
            candidates.add(new File(stage, "routing.tar.gz"));
            candidates.add(new File(build, "routing.tar"));
            for (String profile : PROFILES) {
                candidates.add(new File(stage, mapName(profile)));
                candidates.add(new File(build, mapName(profile)));
            }
            long total = 0;
            for (File file : candidates) {
                if (!file.getCanonicalFile().equals(new File(file.getParentFile().getCanonicalFile(), file.getName()))
                        || (file.exists() && !file.isFile()))
                    throw new IOException("trip-partial-unsafe");
                if (file.isFile()) total = Math.addExact(total, file.length());
            }
            if (expectedBytes <= 0 || total != expectedBytes) throw new IOException("trip-partial-changed");
            long freed = 0;
            for (File file : candidates) {
                if (!file.exists()) continue;
                long size = file.length();
                if (!file.delete()) throw new IOException("trip-partial-delete-failed");
                freed += size;
            }
            // Empty directories only; unknown files remain untouched.
            build.delete();
            stage.delete();
            return freed;
        }
    }

    void remove() throws IOException {
        synchronized (TripPackageStore.class) {
            File removed = new File(installed.getParentFile(), id + ".removed");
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
