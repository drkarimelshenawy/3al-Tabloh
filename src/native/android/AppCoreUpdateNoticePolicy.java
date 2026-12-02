package com.altabloh.app;

import java.net.URI;
import java.util.Map;

/** Pure validation for the Android-only AppCore update notice contract. */
final class AppCoreUpdateNoticePolicy {
    static final String TYPE="appcore_update_v2";
    static int noticeCode(Map<String,String> data,long installed){
        if(!TYPE.equals(data.get("type"))||!"altabloh".equals(data.get("projectId"))||
            !"android".equals(data.get("platform"))||!"production".equals(data.get("channel")))return 0;
        String id=data.get("appcoreNotificationId"),version=data.get("versionCode");
        if(id==null||!id.matches("[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}")||
            version==null||!version.matches("[1-9][0-9]{0,9}"))return 0;
        try{int code=Integer.parseInt(version);return installed>0&&code>installed&&code<=2100000000?code:0;}catch(NumberFormatException e){return 0;}
    }
    private static long number(Map<String,Object> data,String key){Object value=data.get(key);return value instanceof Long||value instanceof Integer?((Number)value).longValue():-1;}
    private static boolean digest(Object value){return value instanceof String&&((String)value).matches("[a-f0-9]{64}");}
    static boolean available(Map<String,Object> d,int code,long installed,long now){
        if(d==null||installed<1||code<=installed||code>2100000000||number(d,"schemaVersion")!=2||
            !"altabloh".equals(d.get("projectId"))||!"android".equals(d.get("platform"))||!"production".equals(d.get("channel"))||
            !"published".equals(d.get("state"))||!"optional".equals(d.get("mode"))||!Boolean.FALSE.equals(d.get("stopped"))||
            number(d,"versionCode")!=code||number(d,"revision")<1||number(d,"availableAt")<0||number(d,"availableAt")>now||
            number(d,"mandatoryAt")<0||number(d,"minimumVersion")<0||number(d,"minimumVersion")>installed||
            number(d,"size")<1||number(d,"size")>512L*1024*1024||!digest(d.get("sha256"))||!digest(d.get("signerSha256")))return false;
        Object name=d.get("versionName"),url=d.get("url");
        if(!(name instanceof String)||((String)name).trim().isEmpty()||((String)name).length()>50||!(url instanceof String))return false;
        try{URI u=URI.create((String)url);return "https".equalsIgnoreCase(u.getScheme())&&"github.com".equalsIgnoreCase(u.getHost())&&
            u.getUserInfo()==null&&(u.getPort()==-1||u.getPort()==443)&&u.getRawQuery()==null&&u.getRawFragment()==null&&
            u.getRawPath().matches("/drkarimelshenawy/(?:3al-Tabloh|AppCore)/releases/download/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+[.]apk");}catch(RuntimeException e){return false;}
    }
}
