package com.altabloh.app;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public final class TripDataAvailabilityTest {
    static final class Head extends HttpURLConnection {
        final int status;
        final String type;
        final long size;
        Head(URL url, int status, String type, long size) {
            super(url); this.status=status; this.type=type; this.size=size;
        }
        public void connect() {}
        public void disconnect() {}
        public boolean usingProxy(){ return false; }
        @Override public int getResponseCode(){
            if(!"HEAD".equals(getRequestMethod()))throw new AssertionError("Must not start an archive download");
            if(getInstanceFollowRedirects())throw new AssertionError("Must not follow external redirects");
            return status;
        }
        @Override public String getContentType(){ return type; }
        @Override public long getContentLengthLong(){ return size; }
        @Override public InputStream getInputStream(){ throw new AssertionError("Must not open a response body"); }
    }
    static void equal(Object a,Object b){ if(!java.util.Objects.equals(a,b))throw new AssertionError(a+" != "+b); }
    public static void main(String[] args)throws Exception{
        String hash="a".repeat(64);
        List<TripDataInstaller.Part> parts=new ArrayList<>();
        for(int i=0;i<5;i++)parts.add(new TripDataInstaller.Part(String.format("routing.tar.gz.%04d",i),10,hash));
        TripDataInstaller.Spec spec=new TripDataInstaller.Spec("eg-fixture","routing.tar.gz","routing.tar",50,hash,100,hash,parts);
        URL base=new URL("https://catalog.example.test/offline-data");
        List<String> probes=new ArrayList<>();
        String state=TripDataInstaller.availability(spec,base,url->{
            equal(url.getHost(),"catalog.example.test");
            probes.add(url.getPath());
            return url.getPath().endsWith(".json")?new Head(url,200,"application/json; charset=UTF-8",500):new Head(url,200,"application/octet-stream",10);
        });
        equal(state,"available");
        equal(probes,Arrays.asList("/offline-data/eg-fixture/manifest.json","/offline-data/eg-fixture/routing.tar.gz.0000",
            "/offline-data/eg-fixture/routing.tar.gz.0002","/offline-data/eg-fixture/routing.tar.gz.0004"));
        equal(TripDataInstaller.availability(spec,base,url->new Head(url,404,null,0)),"unavailable");
        equal(TripDataInstaller.availability(spec,base,url->new Head(url,200,"text/html",100)),"unavailable");
        equal(TripDataInstaller.availability(spec,base,url->new Head(url,503,null,0)),"unknown");
        equal(TripDataInstaller.availability(spec,base,url->new Head(url,302,null,0)),"unknown");
        equal(TripDataInstaller.availability(spec,base,url->{throw new IOException("offline");}),"unknown");
        equal(TripDataInstaller.availability(spec,base,url->
            url.getPath().endsWith(".json")?new Head(url,200,"application/json",500):new Head(url,200,"application/octet-stream",1)),"unavailable");
        equal(TripDataInstaller.availability(spec,new URL("http://not-loopback.example.test"),url->{
            throw new AssertionError("must not contact unauthorized host");}),"unknown");
        System.out.println("PASS: bounded HEAD-only catalogue discovery, available/unavailable/unknown, no payload");
    }
}

