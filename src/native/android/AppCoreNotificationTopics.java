package com.altabloh.app;

import java.util.LinkedHashSet;
import java.util.Set;

/** Exact topic contract shared with AppCore SIMPLE broadcast-contract.mjs. */
final class AppCoreNotificationTopics {
    static final String PREFIX="appcore_v2_altabloh_android_";
    static final String ALL=PREFIX+"all";
    static final String UPDATES=PREFIX+"updates";
    static final String FUEL_PRICES=PREFIX+"fuel_prices_v1";
    static final String NATIVE_GENERAL=PREFIX+"native_v2";
    static String version(int code){
        if(code<1||code>2100000000)throw new IllegalArgumentException("Invalid version code");
        return PREFIX+"v"+code;
    }
    static boolean valid(String topic){
        if(ALL.equals(topic)||UPDATES.equals(topic)||FUEL_PRICES.equals(topic)||NATIVE_GENERAL.equals(topic))return true;
        if(topic==null||!topic.startsWith(PREFIX+"v"))return false;
        String n=topic.substring((PREFIX+"v").length());
        if(!n.matches("[1-9][0-9]{0,9}"))return false;
        try{return version(Integer.parseInt(n)).equals(topic);}catch(IllegalArgumentException ex){return false;}
    }
    static Set<String> desired(boolean enabled,int code){
        Set<String> result=new LinkedHashSet<>();
        if(enabled){result.add(ALL);result.add(version(code));result.add(UPDATES);result.add(FUEL_PRICES);result.add(NATIVE_GENERAL);}
        return result;
    }
    static Set<String> obsolete(Set<String> tracked,Set<String> desired){
        Set<String> result=new LinkedHashSet<>();
        for(String topic:tracked)if(valid(topic)&&!NATIVE_GENERAL.equals(topic)&&!desired.contains(topic))result.add(topic);
        // Drop the legacy audience before capability to prevent temporarily re-entering fallback routing.
        if(tracked.contains(NATIVE_GENERAL)&&!desired.contains(NATIVE_GENERAL))result.add(NATIVE_GENERAL);
        return result;
    }
}
