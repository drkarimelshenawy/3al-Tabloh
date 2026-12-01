package com.altabloh.app;

import android.content.Context;
import android.content.SharedPreferences;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.FirebaseApp;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.HashMap;
import java.util.concurrent.TimeUnit;

/** Optional direct push identity, isolated from device registration and Google sign-in. */
final class AppCoreDirectPush {
    private static final String INSTANCE="appcore-altabloh-direct-push-v2";
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("appcore_direct_push_v2",Context.MODE_PRIVATE);}
    static boolean pending(Context c){return prefs(c).getBoolean("possiblyRegistered",false);}
    private static void mark(Context c,boolean value){
        if(!prefs(c).edit().putBoolean("possiblyRegistered",value).commit())throw new IllegalStateException("Push state storage failed");
    }
    private static FirebaseApp instance(Context c){
        FirebaseApp base=FirebaseApp.getInstance();
        if(!"appcore-2026".equals(base.getOptions().getProjectId()))throw new IllegalStateException("Wrong Firebase project");
        try{return FirebaseApp.getInstance(INSTANCE);}catch(IllegalStateException e){
            FirebaseApp a=FirebaseApp.initializeApp(c,base.getOptions(),INSTANCE);
            com.google.firebase.appcheck.FirebaseAppCheck.getInstance(a).installAppCheckProviderFactory(com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory.getInstance());
            return a;
        }
    }
    static void register(Context c,int version) throws Exception {
        if(version<1||version>2100000000||!AppCoreManagedNotifications.enabled(c)||!AppCoreManagedNotifications.allowed(c))throw new IllegalStateException("Notification consent required");
        FirebaseApp app=instance(c);FirebaseAuth auth=FirebaseAuth.getInstance(app);
        FirebaseUser user=auth.getCurrentUser();
        if(user==null)user=Tasks.await(auth.signInAnonymously(),20,TimeUnit.SECONDS).getUser();
        if(user==null||!user.isAnonymous())throw new IllegalStateException("Anonymous identity unavailable");
        String token=Tasks.await(FirebaseMessaging.getInstance().getToken(),20,TimeUnit.SECONDS);
        if(token==null||token.length()<20||token.length()>4096||!AppCoreManagedNotifications.enabled(c)||!AppCoreManagedNotifications.allowed(c))throw new IllegalStateException("Push consent or token unavailable");
        HashMap<String,Object> data=new HashMap<>();
        data.put("platform","android");data.put("versionCode",version);data.put("token",token);data.put("updatedAt",FieldValue.serverTimestamp());
        mark(c,true);
        Tasks.await(FirebaseFirestore.getInstance(app).collection("altablohAndroidPushSubscriptions").document(user.getUid()).set(data),20,TimeUnit.SECONDS);
    }
    static void remove(Context c) throws Exception {
        if(!pending(c))return;
        FirebaseApp app=instance(c);FirebaseAuth auth=FirebaseAuth.getInstance(app);
        FirebaseUser user=auth.getCurrentUser();
        if(user==null||!user.isAnonymous())throw new IllegalStateException("Deletion identity unavailable");
        Tasks.await(FirebaseFirestore.getInstance(app).collection("altablohAndroidPushSubscriptions").document(user.getUid()).delete(),20,TimeUnit.SECONDS);
        mark(c,false);
        // Keep the identity locally for future opt-in; never affect the independent registry or Google account.
    }
}
