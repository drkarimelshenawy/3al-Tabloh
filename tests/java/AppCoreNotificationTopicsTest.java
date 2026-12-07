package com.altabloh.app;
import java.util.*;
public class AppCoreNotificationTopicsTest {
    static int passed=0;
    static void check(boolean value){if(!value)throw new AssertionError("case "+(passed+1));passed++;}
    public static void main(String[] args){
        String all="appcore_v2_altabloh_android_all",v1="appcore_v2_altabloh_android_v1000502",v2="appcore_v2_altabloh_android_v1000503";
        check(AppCoreNotificationTopics.ALL.equals(all));
        check(AppCoreNotificationTopics.version(1000502).equals(v1));
        String updates="appcore_v2_altabloh_android_updates";
        check(AppCoreNotificationTopics.UPDATES.equals(updates));
        check(AppCoreNotificationTopics.valid(updates));
        String fuel="appcore_v2_altabloh_android_fuel_prices_v1";
        check(AppCoreNotificationTopics.FUEL_PRICES.equals(fuel));
        check(AppCoreNotificationTopics.valid(fuel));
        String nativeV2="appcore_v2_altabloh_android_native_v2";
        check(AppCoreNotificationTopics.NATIVE_GENERAL.equals(nativeV2));
        check(AppCoreNotificationTopics.valid(nativeV2));
        check(new ArrayList<>(AppCoreNotificationTopics.desired(true,1000502)).equals(List.of(all,v1,updates,fuel,nativeV2)));
        List<String> removals=new ArrayList<>(AppCoreNotificationTopics.obsolete(Set.of(all,v1,nativeV2),Set.of()));
        check(removals.size()==3&&removals.subList(0,2).containsAll(Set.of(all,v1))&&removals.get(2).equals(nativeV2));
        check(AppCoreNotificationTopics.obsolete(Set.of(all,v1,updates,fuel),Set.of()).contains(fuel));
        check(AppCoreNotificationTopics.obsolete(Set.of(all,v1,updates),Set.of()).contains(updates));
        check(AppCoreNotificationTopics.desired(false,1000502).isEmpty());
        check(AppCoreNotificationTopics.obsolete(Set.of(all,v1),Set.of(all,v2)).equals(Set.of(v1)));
        check(AppCoreNotificationTopics.obsolete(Set.of(all,v1),Set.of()).equals(Set.of(all,v1)));
        check(AppCoreNotificationTopics.valid(v2));
        check(!AppCoreNotificationTopics.valid("appcore_v2_sona3_android_all"));
        check(!AppCoreNotificationTopics.valid("appcore_v2_altabloh_web_all"));
        check(!AppCoreNotificationTopics.valid("appcore_v2_altabloh_android_v010"));
        check(!AppCoreNotificationTopics.valid("appcore_v2_altabloh_android_v2147483648"));
        check(!AppCoreNotificationTopics.valid("appcore_v2_altabloh_android_v0"));
        check(!AppCoreNotificationTopics.valid(null));
        check(AppCoreNotificationTopics.obsolete(Set.of("exmore_test",v1),Set.of()).equals(Set.of(v1)));
        try{AppCoreNotificationTopics.version(0);throw new AssertionError();}catch(IllegalArgumentException expected){check(true);}
        System.out.println("PASS "+passed+" topic contract checks (no FCM calls)");
    }
}
