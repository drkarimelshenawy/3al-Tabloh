package com.altabloh.app;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.GZIPInputStream;

/** Verified immutable compressed data, independent from the basemap. */
final class TripDataInstaller {
    static final int CHUNK_MAX = 2 * 1024 * 1024;
    static final long MAX_BYTES = 1000L * 1024 * 1024;
    interface Connection { HttpURLConnection open(URL url) throws IOException; }
    interface Validator { void validate(File file) throws Exception; }
    static final class Part {
        final String file, sha; final int bytes;
        Part(String file, int bytes, String sha) {
            this.file=file; this.bytes=bytes; this.sha=sha;
        }
    }
    static final class Spec {
        final String id, compressed, installed, compressedSha, installedSha;
        final long bytes, expanded; final List<Part> parts;
        Spec(String id, String compressed, String installed, long bytes, String compressedSha,
             long expanded, String installedSha, List<Part> parts) throws IOException {
            if (!id.matches("[a-z0-9][a-z0-9-]{0,63}") || !safe(compressed) || !safe(installed)
                    || compressed.equals(installed) || !valid(bytes,compressedSha) || !valid(expanded,installedSha)
                    || parts==null || parts.isEmpty() || parts.size()>2048) throw new IOException("invalid-data-manifest");
            long total=0; Set<String> names=new HashSet<>();
            for (Part part:parts) {
                if (!safe(part.file)||!part.file.startsWith(compressed+".")||!names.add(part.file)
                        || part.bytes>CHUNK_MAX||!valid(part.bytes,part.sha)) throw new IOException("invalid-data-part");
                total+=part.bytes;
            }
            if (total!=bytes) throw new IOException("invalid-data-size");
            this.id=id;this.compressed=compressed;this.installed=installed;this.bytes=bytes;this.compressedSha=compressedSha;
            this.expanded=expanded;this.installedSha=installedSha;this.parts=Collections.unmodifiableList(new ArrayList<>(parts));
        }
    }
    private static boolean safe(String name) { return name!=null&&name.matches("[a-z0-9][a-z0-9.-]{0,95}")&&!name.contains(".."); }
    private static boolean valid(long bytes,String sha) { return bytes>0&&bytes<=MAX_BYTES&&sha!=null&&sha.matches("[a-f0-9]{64}"); }
    static void pause(AtomicBoolean paused) throws IOException { if (paused.get()||Thread.currentThread().isInterrupted()) throw new IOException("data-download-paused"); }
    private static boolean digestMatches(byte[] actual,String expected) {
        for(int i=0;i<actual.length;i++) if((actual[i]&255)!=Integer.parseInt(expected.substring(i*2,i*2+2),16)) return false;
        return true;
    }
    static boolean verified(File file,long bytes,String sha,AtomicBoolean paused) throws Exception {
        if(!file.isFile()||file.length()!=bytes) return false;
        MessageDigest digest=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new FileInputStream(file)) {
            byte[] buffer=new byte[65536];
            for(int n;(n=in.read(buffer))!=-1;) {pause(paused);digest.update(buffer,0,n);}
        }
        return digestMatches(digest.digest(),sha);
    }
    static File checkedFile(File parent,String name) throws IOException {
        if(!safe(name))throw new IOException("invalid-data-file");
        File file=new File(parent,name);
        if(!file.getCanonicalFile().equals(new File(parent.getCanonicalFile(),name)) || (file.exists()&&!file.isFile()))
            throw new IOException("invalid-data-path");
        return file;
    }
    static IOException httpFailure(int status, String permanent) {
        return new IOException(status == 408 || status == 429 || (status >= 500 && status < 600)
            ? "offline-http-retry" : permanent);
    }
    static byte[] fetch(URL url,Part part,AtomicBoolean paused,Connection factory) throws Exception {
        HttpURLConnection c=factory.open(url);
        try {
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);c.setConnectTimeout(10000);c.setReadTimeout(10000);
            c.setRequestProperty("Accept-Encoding","identity");
            int status=c.getResponseCode();
            if(status!=200)throw httpFailure(status,"data-unavailable");
            String encoding=c.getHeaderField("Content-Encoding");
            if(encoding!=null&&!"identity".equalsIgnoreCase(encoding))throw new IOException("invalid-data-encoding");
            if(c.getContentLengthLong()>=0&&c.getContentLengthLong()!=part.bytes)throw new IOException("invalid-data-size");
            byte[] data=new byte[part.bytes];int offset=0;
            try(InputStream in=c.getInputStream()) {
                while(offset<data.length){pause(paused);int n=in.read(data,offset,Math.min(65536,data.length-offset));if(n<0)throw new EOFException("incomplete-data-part");offset+=n;}
                if(in.read()!=-1)throw new IOException("oversized-data-part");
            }
            if(!digestMatches(MessageDigest.getInstance("SHA-256").digest(data),part.sha))throw new IOException("data-part-checksum");
            return data;
        } finally { c.disconnect(); }
    }
    /** Checks only response headers; never opens an archive stream or a file. */
    static String availability(Spec spec, URL base, Connection factory) {
        if (!"https".equals(base.getProtocol())
                && !("http".equals(base.getProtocol()) && "127.0.0.1".equals(base.getHost()))) return "unknown";
        try {
            String stem = base.toString().replaceAll("/+$", "") + "/" + spec.id + "/";
            String manifest = metadata(new URL(stem + "manifest.json"), -1, factory);
            if (!"available".equals(manifest)) return manifest;
            Set<Integer> samples = new LinkedHashSet<>(Arrays.asList(0, spec.parts.size() / 2, spec.parts.size() - 1));
            for (int index : samples) {
                Part part = spec.parts.get(index);
                String state = metadata(new URL(stem + part.file), part.bytes, factory);
                if (!"available".equals(state)) return state;
            }
            return "available";
        } catch (Exception failure) { return "unknown"; }
    }

    private static String metadata(URL url, long bytes, Connection factory) throws IOException {
        HttpURLConnection c = factory.open(url);
        try {
            c.setRequestMethod("HEAD");
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setConnectTimeout(2800);
            c.setReadTimeout(2800);
            c.setRequestProperty("Accept-Encoding", "identity");
            int status = c.getResponseCode();
            if (status == 404 || status == 410) return "unavailable";
            if (status != 200) return "unknown";
            String type = c.getContentType();
            if (type != null) type = type.toLowerCase(Locale.ROOT);
            if (type != null && type.startsWith("text/html")) return "unavailable";
            if (bytes < 0) return type != null && type.startsWith("application/json") ? "available" : "unknown";
            long length = c.getContentLengthLong();
            if (length >= 0 && length != bytes) return "unavailable";
            boolean binary = type != null && (type.startsWith("application/octet-stream")
                    || type.startsWith("application/gzip") || type.startsWith("application/x-gzip")
                    || type.startsWith("binary/octet-stream"));
            return binary || (type == null && length == bytes) ? "available" : "unknown";
        } finally { c.disconnect(); }
    }

    static void install(Spec spec,URL base,File directory,AtomicBoolean paused,Connection factory,Validator validator) throws Exception {
        pause(paused);
        if(!"https".equals(base.getProtocol()) && !("http".equals(base.getProtocol())&&"127.0.0.1".equals(base.getHost())))throw new IOException("invalid-data-host");
        if(!directory.isDirectory()&&!directory.mkdirs())throw new IOException("data-storage-unavailable");
        File ready=checkedFile(directory,spec.installed),partial=checkedFile(directory,spec.compressed+".partial"),expanded=checkedFile(directory,spec.installed+".partial");
        if(verified(ready,spec.expanded,spec.installedSha,paused)){validator.validate(ready);return;}
        if(directory.getUsableSpace()<Math.max(0L,spec.bytes-partial.length())+spec.expanded+8L*1024*1024)throw new IOException("insufficient-data-storage");
        MessageDigest whole=MessageDigest.getInstance("SHA-256");
        try(RandomAccessFile out=new RandomAccessFile(partial,"rw")) {
            long offset=0;
            for(Part p:spec.parts) {
                pause(paused);byte[] data=null;
                if(out.length()>=offset+p.bytes){data=new byte[p.bytes];out.seek(offset);out.readFully(data);if(!digestMatches(MessageDigest.getInstance("SHA-256").digest(data),p.sha))data=null;}
                if(data==null){out.setLength(offset);data=fetch(new URL(base.toString()+"/"+spec.id+"/"+p.file),p,paused,factory);pause(paused);out.seek(offset);out.write(data);out.getFD().sync();}
                whole.update(data);offset+=data.length;
            }
            out.setLength(offset);
            if(offset!=spec.bytes||!digestMatches(whole.digest(),spec.compressedSha))throw new IOException("data-checksum");
        }
        try {
            MessageDigest hash=MessageDigest.getInstance("SHA-256");long count=0;
            try(InputStream in=new GZIPInputStream(new FileInputStream(partial),65536);FileOutputStream out=new FileOutputStream(expanded)) {
                byte[] buffer=new byte[65536];
                for(int n;(n=in.read(buffer))!=-1;){pause(paused);count+=n;if(count>spec.expanded)throw new IOException("oversized-data-expansion");out.write(buffer,0,n);hash.update(buffer,0,n);}
                if(count!=spec.expanded||!digestMatches(hash.digest(),spec.installedSha))throw new IOException("data-expanded-checksum");out.getFD().sync();
            }
            pause(paused);validator.validate(expanded);pause(paused);
            if(!expanded.renameTo(ready))throw new IOException("data-install-failed");
            partial.delete();
        } finally { expanded.delete(); }
    }
}
