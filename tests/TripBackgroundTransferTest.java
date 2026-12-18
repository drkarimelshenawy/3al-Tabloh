package com.altabloh.app;

import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.GZIPOutputStream;
import org.json.JSONArray;

/** Standalone JVM checks for the actual installers used by the durable queue. */
public final class TripBackgroundTransferTest {
    private static void check(boolean value) { if (!value) throw new AssertionError(); }

    private static String sha(byte[] bytes) throws Exception {
        StringBuilder result = new StringBuilder();
        for (byte b : MessageDigest.getInstance("SHA-256").digest(bytes)) result.append(String.format("%02x", b & 255));
        return result.toString();
    }

    private static class Reply extends HttpURLConnection {
        final int status;
        final byte[] bytes;
        final long length;
        final String range;
        Reply(URL url, int status, byte[] bytes, long length, String range) {
            super(url); this.status=status; this.bytes=bytes; this.length=length; this.range=range;
        }
        @Override public int getResponseCode() { return status; }
        @Override public long getContentLengthLong() { return length; }
        @Override public String getHeaderField(String field) { return "Content-Range".equals(field)?range:null; }
        @Override public InputStream getInputStream() { return new ByteArrayInputStream(bytes); }
        @Override public void connect() {}
        @Override public void disconnect() {}
        @Override public boolean usingProxy() { return false; }
    }

    private static void testMap(Path root) throws Exception {
        byte[] map=new byte[768];
        new Random(2304).nextBytes(map);
        File partial=root.resolve("map.partial").toFile();
        URL url=new URL("https://example.invalid/map.pmtiles");
        try {
            TripDirectMapDownload.transfer(url,partial,map.length,sha(map),new AtomicBoolean(),
                u->new Reply(u,200,Arrays.copyOf(map,256),map.length,null));
            throw new AssertionError("accepted a truncated map");
        } catch (EOFException expected) { check(TablohOfflineDownloadWorker.retryable(expected)); }
        check(partial.length()==256);
        TripDirectMapDownload.transfer(url,partial,map.length,sha(map),new AtomicBoolean(),
            u->new Reply(u,206,Arrays.copyOfRange(map,256,map.length),map.length-256,"bytes 256-767/768"){
                @Override public int getResponseCode(){
                    check("bytes=256-".equals(getRequestProperty("Range")));return super.getResponseCode();
                }
            });
        check(Arrays.equals(map,Files.readAllBytes(partial.toPath())));
    }

    private static void testData(Path root) throws Exception {
        byte[] archive=new byte[2048];
        new Random(8239).nextBytes(archive);
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        try (GZIPOutputStream out=new GZIPOutputStream(bytes)) { out.write(archive); }
        byte[] compressed=bytes.toByteArray();
        byte[] first=Arrays.copyOf(compressed,512), second=Arrays.copyOfRange(compressed,512,compressed.length);
        for(String name:new String[]{"routing.tar","places.sqlite"}){
            String zip=name+".gz", id="eg-c-fixture";
            Path dir=Files.createDirectory(root.resolve(name));
            TripDataInstaller.Spec spec=new TripDataInstaller.Spec(id,zip,name,compressed.length,sha(compressed),
                archive.length,sha(archive),Arrays.asList(new TripDataInstaller.Part(zip+".0000",first.length,sha(first)),
                    new TripDataInstaller.Part(zip+".0001",second.length,sha(second))));
            URL base=new URL("https://example.invalid/offline-data");
            try {
                TripDataInstaller.install(spec,base,dir.toFile(),new AtomicBoolean(),u->u.getPath().endsWith(".0000")
                    ?new Reply(u,200,first,first.length,null):new Reply(u,503,new byte[0],0,null),
                    f->{throw new AssertionError("validated an incomplete file");});
                throw new AssertionError("accepted a failed HTTP response");
            } catch (IOException expected) { check(TablohOfflineDownloadWorker.retryable(expected)); }
            check(Files.size(dir.resolve(zip+".partial"))==first.length && !Files.exists(dir.resolve(name)));
            TripDataInstaller.install(spec,base,dir.toFile(),new AtomicBoolean(),u->{
                check(u.getPath().endsWith(".0001"));return new Reply(u,200,second,second.length,null);
            },f->check(Arrays.equals(archive,Files.readAllBytes(f.toPath()))));
            check(Files.exists(dir.resolve(name)) && !Files.exists(dir.resolve(zip+".partial")));
        }
    }

    public static void main(String[] args) throws Exception {
        JSONArray valid=new JSONArray("[{\"kind\":\"map\",\"id\":\"eg-c-map-test\",\"profile\":\"balanced\"},"
            +"{\"kind\":\"graph\",\"id\":\"eg-delta-test\"}]");
        check(TablohOfflineDownloadWorker.parse(valid).size()==2);
        for(String wrong:new String[]{"[]","[{\"kind\":\"url\",\"id\":\"a\"}]",
            "[{\"kind\":\"search\",\"id\":\"../places\"}]",
            "[{\"kind\":\"graph\",\"id\":\"eg-delta-test\"},{\"kind\":\"graph\",\"id\":\"eg-delta-test\"}]"}){
            try {TablohOfflineDownloadWorker.parse(new JSONArray(wrong));throw new AssertionError("accepted "+wrong);}
            catch(IOException expected){}
        }
        check(!TablohOfflineDownloadWorker.retryable(TripDataInstaller.httpFailure(404,"unavailable")));
        check(TablohOfflineDownloadWorker.retryable(TripDataInstaller.httpFailure(429,"unavailable")));
        check(TablohOfflineDownloadWorker.retryable(new IOException("trip-wifi-unavailable")));
        check(!TablohOfflineDownloadWorker.retryable(new IOException("insufficient-data-storage")));
        Path root=Files.createTempDirectory("tabloh-background-download-test");
        try { testMap(root);testData(root); }
        finally { try(java.util.stream.Stream<Path> paths=Files.walk(root)){
            for(Path path:paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new))Files.deleteIfExists(path);
        } }
        System.out.println("PASS: queue validation, retry classification, PMTiles Range resume, graph/search retained chunks and file verification");
    }
}
