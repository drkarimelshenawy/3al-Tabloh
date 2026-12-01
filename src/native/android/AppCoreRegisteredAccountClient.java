package com.altabloh.app;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.os.Build;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.FirebaseApp;
import com.google.firebase.appcheck.FirebaseAppCheck;
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GoogleAuthProvider;
import com.google.firebase.auth.UserInfo;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.Source;
import com.google.firebase.firestore.WriteBatch;
import org.json.JSONObject;
import javax.net.ssl.HttpsURLConnection;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.TimeUnit;

/** Explicit consent only; staged until coordinated approval. No use of anonymous installation authentication. */
public final class AppCoreRegisteredAccountClient {
    public static final boolean ENABLED=false;
    private static final String NAME="altabloh-account-administration";
    private static final String APP_ID="1:316863421809:android:fd62e50bbf0f6da44f2ad0";
    private static final String ENDPOINT="https://appcore-poc.dr-karimelshenawy.workers.dev/api/v1/apps/altabloh/registered-account";
    private AppCoreRegisteredAccountClient(){}
    static synchronized String execute(Context c,String credential,String sub,String email,boolean delete) throws Exception {
        if(!ENABLED||!"com.altabloh.app".equals(c.getPackageName()))return "not-enabled";
        FirebaseApp base=FirebaseApp.getInstance();
        if(!"appcore-2026".equals(base.getOptions().getProjectId())||!APP_ID.equals(base.getOptions().getApplicationId()))return "not-enabled";
        FirebaseApp app;try{app=FirebaseApp.getInstance(NAME);}catch(IllegalStateException absent){app=FirebaseApp.initializeApp(c,base.getOptions(),NAME);}
        if(!APP_ID.equals(app.getOptions().getApplicationId()))return "not-enabled";
        FirebaseAuth auth=FirebaseAuth.getInstance(app);
        try{
            auth.signOut();
            FirebaseAppCheck check=FirebaseAppCheck.getInstance(app);check.installAppCheckProviderFactory(PlayIntegrityAppCheckProviderFactory.getInstance());
            String attestation=Tasks.await(check.getAppCheckToken(false),25,TimeUnit.SECONDS).getToken();
            if(attestation==null||attestation.isEmpty())return "unconfirmed";
            FirebaseUser user=Tasks.await(auth.signInWithCredential(GoogleAuthProvider.getCredential(credential,null))).getUser();
            if(user==null||user.isAnonymous()||!user.isEmailVerified()||!email.equalsIgnoreCase(user.getEmail())||!user.getUid().matches("[A-Za-z0-9_-]{1,128}"))return "unconfirmed";
            boolean same=false;for(UserInfo info:user.getProviderData())if("google.com".equals(info.getProviderId())&&sub.equals(info.getUid()))same=true;
            if(!same)return "unconfirmed";
            if(delete){
                FirebaseFirestore db=FirebaseFirestore.getInstance(app);
                DocumentReference record=db.collection("registeredAccounts").document("altabloh").collection("items").document(user.getUid()),marker=db.collection("registeredAccountDeletionMarkers").document("altabloh").collection("items").document(user.getUid());
                WriteBatch batch=db.batch();batch.set(marker,Collections.singletonMap("deletedAt",FieldValue.serverTimestamp()));batch.delete(record);Tasks.await(batch.commit(),25,TimeUnit.SECONDS);
                return !Tasks.await(record.get(Source.SERVER),20,TimeUnit.SECONDS).exists()&&Tasks.await(marker.get(Source.SERVER),20,TimeUnit.SECONDS).exists()?"deleted":"unconfirmed";
            }
            String token=Tasks.await(user.getIdToken(false),20,TimeUnit.SECONDS).getToken();if(token==null)return "unconfirmed";
            PackageInfo info=c.getPackageManager().getPackageInfo(c.getPackageName(),0);long version=Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;
            if(version<1||version>2100000000)return "unconfirmed";
            byte[] body=new JSONObject().put("versionCode",version).put("consent",true).toString().getBytes(StandardCharsets.UTF_8);
            HttpsURLConnection conn=(HttpsURLConnection)new URL(ENDPOINT).openConnection();
            try{
                conn.setRequestMethod("POST");conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(10000);conn.setReadTimeout(10000);conn.setUseCaches(false);conn.setDoOutput(true);
                conn.setRequestProperty("Authorization","Bearer "+token);conn.setRequestProperty("X-Firebase-AppCheck",attestation);conn.setRequestProperty("Content-Type","application/json");conn.setFixedLengthStreamingMode(body.length);
                try(java.io.OutputStream out=conn.getOutputStream()){out.write(body);}
                int code=conn.getResponseCode();if(code==403||code==503)return "not-enabled";if(code!=200)return "unconfirmed";
                ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=conn.getInputStream()){byte[] b=new byte[512];int n;while((n=in.read(b))!=-1){if(out.size()+n>1024)return "unconfirmed";out.write(b,0,n);}}
                String status=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8)).optString("status");return "registered".equals(status)||"already_registered".equals(status)?status:"unconfirmed";
            }finally{conn.disconnect();}
        }finally{auth.signOut();}
    }
}
