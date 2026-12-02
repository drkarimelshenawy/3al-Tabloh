package com.altabloh.app;
import java.util.*;
public class AppCoreUpdateNoticePolicyTest {
    static int passed;
    static void check(boolean ok){if(!ok)throw new AssertionError("case "+(passed+1));passed++;}
    public static void main(String[] args){
        Map<String,String> m=new HashMap<>(Map.of("type","appcore_update_v2","projectId","altabloh","platform","android","channel","production","versionCode","1000804","appcoreNotificationId","fa3ba680-0000-4000-8000-0123456789ab"));
        check(AppCoreUpdateNoticePolicy.noticeCode(m,1000803)==1000804);
        check(AppCoreUpdateNoticePolicy.noticeCode(m,1000804)==0);
        check(AppCoreUpdateNoticePolicy.noticeCode(m,1000805)==0);
        for(String key:List.of("type","projectId","platform","channel","appcoreNotificationId")){String value=m.put(key,"wrong");check(AppCoreUpdateNoticePolicy.noticeCode(m,1000803)==0);m.put(key,value);}
        for(String value:List.of("0","01000804","-1","2147483648","1000804.0","1e8")){m.put("versionCode",value);check(AppCoreUpdateNoticePolicy.noticeCode(m,1000803)==0);}
        Map<String,Object> d=new HashMap<>();d.put("schemaVersion",2L);d.put("projectId","altabloh");d.put("platform","android");d.put("channel","production");d.put("state","published");d.put("mode","optional");d.put("stopped",false);d.put("versionCode",1000804L);d.put("revision",1L);d.put("availableAt",0L);d.put("mandatoryAt",0L);d.put("minimumVersion",0L);d.put("size",100L);d.put("sha256","a".repeat(64));d.put("signerSha256","b".repeat(64));d.put("versionName","1.0.8.4");d.put("url","https://github.com/drkarimelshenawy/3al-Tabloh/releases/download/v1.0.8.4/app.apk");
        check(AppCoreUpdateNoticePolicy.available(d,1000804,1000803,100));
        check(!AppCoreUpdateNoticePolicy.available(d,1000805,1000803,100));
        check(!AppCoreUpdateNoticePolicy.available(d,1000804,1000804,100));
        check(!AppCoreUpdateNoticePolicy.available(null,1000804,1000803,100));
        for(Map.Entry<String,Object> e:Map.<String,Object>ofEntries(Map.entry("stopped",true),Map.entry("availableAt",101L),Map.entry("minimumVersion",1000804L),Map.entry("state","draft"),Map.entry("mode","required"),Map.entry("sha256","bad"),Map.entry("signerSha256","bad"),Map.entry("url","https://evil.example/app.apk"),Map.entry("revision",0L),Map.entry("size",0L)).entrySet()){Object old=d.put(e.getKey(),e.getValue());check(!AppCoreUpdateNoticePolicy.available(d,1000804,1000803,100));d.put(e.getKey(),old);}
        System.out.println("PASS "+passed+" update notice policy checks");
    }
}
