package com.altabloh.app;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.TreeSet;

/** Metadata-only comparator; inputs must come from the installed and trusted publisher catalogs. */
final class OfflinePackUpdateCore {
    static final long MAX_BYTES = 1000L * 1024 * 1024;
    static boolean key(String id) { return id != null && id.matches("[a-z0-9][a-z0-9-]{0,63}"); }
    static boolean hash(String sha) { return sha != null && sha.matches("[a-f0-9]{64}"); }
    static String note(String value) {
        if (value == null) return null;
        String line=value.replaceAll("[\\p{Cc}\\p{Cf}]+"," ").replaceAll("\\s+"," ").trim();
        if (line.isEmpty()) return null;
        return line.codePointCount(0,line.length())<=240?line:line.substring(0,line.offsetByCodePoints(0,239))+"…";
    }
    static final class Baseline {
        final String kind,key,sha;
        final long generation;
        Baseline(String kind,String key,String sha,long generation){this.kind=kind;this.key=key;this.sha=sha;this.generation=generation;}
    }
    static final class Release {
        final String kind,key,sha,reason,target;
        final long generation,bytes;
        final List<String> replaces;
        final boolean available;
        Release(String kind,String key,String sha,long generation,List<String> replaces,long bytes,boolean available,String reason,String target) {
            this.kind=kind;this.key=key;this.sha=sha;this.generation=generation;this.bytes=bytes;this.available=available;
            this.reason=note(reason);this.target=target;
            TreeSet<String> list=new TreeSet<>();
            boolean valid=replaces!=null&&replaces.size()<=32;
            if(valid)for(String prior:replaces){if(!hash(prior)||prior.equals(sha)){valid=false;break;}list.add(prior);}
            this.replaces=valid?Collections.unmodifiableList(new ArrayList<>(list)):null;
        }
    }
    static final class Offer {
        final Baseline old;
        final Release next;
        final String notificationKey;
        Offer(Baseline old,Release next){this.old=old;this.next=next;notificationKey=next.kind+":"+next.key+":"+next.sha;}
    }
    static String identity(String kind,String key) {
        return ("map".equals(kind)||"search".equals(kind)||"graph".equals(kind))&&key(key)?kind+":"+key:null;
    }
    static List<Offer> compare(List<Baseline> installed,List<Release> available) {
        if(installed==null||available==null||installed.size()>256||available.size()>256)return Collections.emptyList();
        Map<String,Baseline> baselines=new TreeMap<>();
        Map<String,Release> releases=new TreeMap<>();
        TreeSet<String> ambiguous=new TreeSet<>();
        for(Baseline row:installed){
            if(row==null)continue;
            String id=identity(row.kind,row.key);if(id==null)continue;
            if(!hash(row.sha)||row.generation<0){ambiguous.add(id);continue;}
            Baseline prior=baselines.put(id,row);
            if(prior!=null&&(!prior.sha.equals(row.sha)||prior.generation!=row.generation))ambiguous.add(id);
        }
        for(Release row:available){
            if(row==null)continue;
            String id=identity(row.kind,row.key);if(id==null||!baselines.containsKey(id))continue;
            if(!hash(row.sha)||!key(row.target)||row.generation<0||row.replaces==null||row.bytes<=0||row.bytes>MAX_BYTES){ambiguous.add(id);continue;}
            Release old=releases.put(id,row);
            if(old!=null&&!(old.available==row.available&&old.bytes==row.bytes&&old.generation==row.generation
                &&old.sha.equals(row.sha)&&old.target.equals(row.target)&&Objects.equals(old.reason,row.reason)&&old.replaces.equals(row.replaces)))
                ambiguous.add(id);
        }
        List<Offer> result=new ArrayList<>();
        for(Map.Entry<String,Baseline> entry:baselines.entrySet()){
            Baseline old=entry.getValue();Release next=releases.get(entry.getKey());
            if(ambiguous.contains(entry.getKey())||next==null||!next.available||next.sha.equals(old.sha))continue;
            boolean higher=old.generation>0&&next.generation>0?next.generation>old.generation:next.replaces.contains(old.sha);
            if(higher)result.add(new Offer(old,next));
        }
        return Collections.unmodifiableList(result);
    }
    private OfflinePackUpdateCore(){}
}
