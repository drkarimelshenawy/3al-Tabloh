package com.altabloh.app;
import com.sun.net.httpserver.HttpServer;
import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.atomic.*;
import java.util.zip.GZIPOutputStream;

public final class TripDataInstallerTest {
    static int count;
    static void ok(boolean pass,String name){if(!pass)throw new AssertionError(name);count++;System.out.println("PASS "+name);}
    static String sha(byte[] data)throws Exception{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));}
    static void fail(Throwing action,String label)throws Exception{try{action.run();throw new AssertionError(label);}catch(IOException expected){ok(true,label);}}
    interface Throwing{void run()throws Exception;}
    public static void main(String[] args)throws Exception{
        byte[] raw=new byte[3*1024*1024+97];new Random(23).nextBytes(raw);ByteArrayOutputStream out=new ByteArrayOutputStream();
        try(GZIPOutputStream gz=new GZIPOutputStream(out)){gz.write(raw);}byte[] zipped=out.toByteArray();
        List<TripDataInstaller.Part> parts=new ArrayList<>();Map<String,byte[]> payloads=new HashMap<>();
        for(int i=0,n=0;i<zipped.length;i+=TripDataInstaller.CHUNK_MAX,n++){byte[] data=Arrays.copyOfRange(zipped,i,Math.min(zipped.length,i+TripDataInstaller.CHUNK_MAX));String file="places.sqlite.gz."+n;parts.add(new TripDataInstaller.Part(file,data.length,sha(data)));payloads.put(file,data);}
        TripDataInstaller.Spec spec=new TripDataInstaller.Spec("eg-c-search-20261215","places.sqlite.gz","places.sqlite",zipped.length,sha(zipped),raw.length,sha(raw),parts);
        AtomicInteger requests=new AtomicInteger();AtomicBoolean rejectSecond=new AtomicBoolean(),badBytes=new AtomicBoolean(),paused=new AtomicBoolean();
        HttpServer server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);server.createContext("/",ex->{try{requests.incrementAndGet();String name=ex.getRequestURI().getPath().substring(ex.getRequestURI().getPath().lastIndexOf('/')+1);byte[] payload=payloads.get(name);if(payload==null||(rejectSecond.get()&&name.endsWith(".1"))){ex.sendResponseHeaders(503,-1);return;}if(badBytes.get()){payload=payload.clone();payload[0]^=1;}ex.sendResponseHeaders(200,payload.length);ex.getResponseBody().write(payload);}finally{ex.close();}});server.start();
        File dir=Files.createTempDirectory("tabloh-data-test").toFile();File ready=new File(dir,"places.sqlite"),partial=new File(dir,"places.sqlite.gz.partial");URL base=new URL("http://127.0.0.1:"+server.getAddress().getPort()+"/offline-data");
        TripDataInstaller.Validator validator=f->{if(!Arrays.equals(raw,Files.readAllBytes(f.toPath())))throw new IOException("validator");};
        Throwing install=()->TripDataInstaller.install(spec,base,dir,paused,u->(HttpURLConnection)u.openConnection(),validator);
        try{
            rejectSecond.set(true);fail(install,"interrupted second chunk");ok(!ready.exists()&&partial.length()==parts.get(0).bytes,"verified partial only");
            rejectSecond.set(false);int before=requests.get();install.run();ok(requests.get()==before+1,"resume skips verified chunk");ok(Arrays.equals(raw,Files.readAllBytes(ready.toPath()))&&!partial.exists(),"expanded digest and atomic install");
            before=requests.get();install.run();ok(requests.get()==before,"verified installed file reused");ready.delete();
            Files.write(partial.toPath(),new byte[parts.get(0).bytes]);before=requests.get();install.run();ok(requests.get()==before+2,"corrupt prefix redownloaded");ready.delete();
            badBytes.set(true);fail(install,"reject altered chunk");ok(!ready.exists(),"no installation after corrupt download");badBytes.set(false);
            paused.set(true);before=requests.get();fail(install,"pause before network");ok(requests.get()==before,"paused makes no requests");paused.set(false);
            fail(()->TripDataInstaller.install(spec,base,dir,paused,u->(HttpURLConnection)u.openConnection(),f->{throw new IOException("schema");}),"schema validator rejects database");ok(!ready.exists()&&!new File(dir,"places.sqlite.partial").exists(),"failed validation removes expanded temp");
            install.run();ok(ready.exists(),"verified compressed bytes reused after validator failure");
            fail(()->new TripDataInstaller.Spec("../bad","a","b",1,"a".repeat(64),1,"a".repeat(64),parts),"unsafe package id");
            fail(()->new TripDataInstaller.Spec("valid","places.sqlite.gz","places.sqlite",1,"a".repeat(64),1,"a".repeat(64),parts),"manifest sum mismatch");
            ok(TripSearchQuery.normalize("الطَّيبي ١٢، الإسكندرية").equals("الطيبي 12 الاسكندريه"),"Arabic and digit normalization");
            ok(TripSearchQuery.match("صيدلية الطيبي محطة الرمل").equals("\"صيدليه\" \"الطيبي\" \"محطه\" \"الرمل\""),"literal FTS tokens");
            ok(TripSearchQuery.match("شارع 12*").equals("\"شارع\" \"12\""),"numeric addresses exact");
            ok(TripSearchQuery.match("\" OR *").equals("\"or\""),"FTS syntax cannot be injected");
            ok(TripSearchQuery.match("a".repeat(161)).isEmpty(),"query length bounded");
            ok(TripSearchQuery.distance(31,30,31,30)==0,"distance zero");
            System.out.println(count+" assertions passed");
        }finally{server.stop(0);try(var files=Files.list(dir.toPath())){for(Path p:files.toList())Files.deleteIfExists(p);}dir.delete();}
    }
}
