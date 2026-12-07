package com.altabloh.app;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Pure, bounded AppCore Android general-notification payload and dedup policy. */
final class AppCoreGeneralNoticePolicy {
    static final String TYPE="appcore_general_v2";
    static final int MAX_RECORDS=256;
    static final long RETENTION_MS=7L*24*60*60*1000;
    static final class Notice {
        final String id,title,body,route;
        Notice(String id,String title,String body,String route){this.id=id;this.title=title;this.body=body;this.route=route;}
    }
    private static String id(String raw){
        if(raw==null||!raw.matches("[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"))return null;
        return raw.toLowerCase(Locale.ROOT);
    }
    private static boolean label(String raw,int limit){
        return raw!=null&&raw.length()<=limit&&!raw.trim().isEmpty()&&!raw.chars().anyMatch(c->Character.isISOControl(c)&&c!='\n'&&c!='\t');
    }
    static Notice parse(Map<String,String> data){
        if(data==null||!TYPE.equals(data.get("type"))||!"altabloh".equals(data.get("appId"))||!"altabloh".equals(data.get("projectId")))return null;
        String primary=data.get("notificationId"),alias=data.get("appcoreNotificationId"),key=id(primary);
        if(key==null||!key.equals(id(alias)))return null;
        String title=data.get("title"),body=data.get("body"),route=data.get("route");
        if(!label(title,100)||!label(body,1000))return null;
        if(route==null||!route.matches("#/(home|settings/(about|notifications))"))route=null;
        return new Notice(key,title.trim(),body.trim(),route);
    }
    static boolean seen(long recorded,long now){
        return recorded>0&&(recorded>=now||now-recorded<=RETENTION_MS);
    }
    static List<String> discard(Map<String,?> values,String keep,long now){
        List<String> remove=new ArrayList<>(),oldest=new ArrayList<>();
        for(Map.Entry<String,?> entry:values.entrySet()){
            if(keep.equals(entry.getKey()))continue;
            Object value=entry.getValue();
            if(id(entry.getKey())==null||!(value instanceof Long)||!seen((Long)value,now))remove.add(entry.getKey());
            else oldest.add(entry.getKey());
        }
        oldest.sort(Comparator.<String>comparingLong(k->(Long)values.get(k)).thenComparing(Comparator.naturalOrder()));
        for(int i=0;i<oldest.size()-(MAX_RECORDS-1);i++)remove.add(oldest.get(i));
        return remove;
    }
}
