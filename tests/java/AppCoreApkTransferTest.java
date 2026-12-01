package com.altabloh.app;
import java.io.*;
import java.net.URI;
import java.nio.file.Files;
import java.util.*;
public class AppCoreApkTransferTest {
    static int passed=0;
    static void check(boolean yes){if(!yes)throw new AssertionError("case "+(passed+1));passed++;}
    public static void main(String[] args)throws Exception{
        check(AppCoreApkTransfer.initialUrl(URI.create("https://github.com/drkarimelshenawy/3al-Tabloh/releases/download/v1/app.apk")));
        check(!AppCoreApkTransfer.initialUrl(URI.create("https://github.com.evil.com/drkarimelshenawy/3al-Tabloh/releases/download/v1/app.apk")));
        check(!AppCoreApkTransfer.initialUrl(URI.create("https://github.com:8443/drkarimelshenawy/3al-Tabloh/releases/download/v1/app.apk")));
        check(!AppCoreApkTransfer.initialUrl(URI.create("https://github.com/drkarimelshenawy/3al-Tabloh/releases/download/v1/app.apk?x=y")));
        check(AppCoreApkTransfer.redirectUrl(URI.create("https://release-assets.githubusercontent.com/abc?token=x")));
        check(!AppCoreApkTransfer.redirectUrl(URI.create("http://release-assets.githubusercontent.com/abc")));
        check(!AppCoreApkTransfer.redirectUrl(URI.create("https://release-assets.githubusercontent.com.evil.com/abc")));
        check(AppCoreApkTransfer.rangeMatches("bytes 1-2/3",1,3));
        check(!AppCoreApkTransfer.rangeMatches("bytes 0-2/3",1,3));
        File f=Files.createTempFile("apk-test",".part").toFile();
        try{
            List<Long> progress=new ArrayList<>();
            try{AppCoreApkTransfer.copy(new ByteArrayInputStream(new byte[]{97}),f,0,3,(n,t)->progress.add(n));throw new AssertionError();}catch(EOFException expected){check(f.length()==1);}
            AppCoreApkTransfer.copy(new ByteArrayInputStream(new byte[]{98,99}),f,1,3,(n,t)->progress.add(n));
            check(Arrays.equals(Files.readAllBytes(f.toPath()),new byte[]{97,98,99}));
            check(progress.equals(Arrays.asList(0L,1L,1L,3L)));
            check(AppCoreApkTransfer.sha256(f).equals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"));
            check(AppCoreApkTransfer.download(URI.create("https://github.com/drkarimelshenawy/3al-Tabloh/releases/download/v1/app.apk"),f,3,AppCoreApkTransfer.sha256(f),(n,t)->{}).equals(f));
            try{AppCoreApkTransfer.copy(new ByteArrayInputStream(new byte[]{1,2}),f,3,4,(n,t)->{});throw new AssertionError();}catch(IOException expected){check(f.length()==3);}
        }finally{f.delete();}
        System.out.println("PASS "+passed+" transfer checks (no real network)");
    }
}
