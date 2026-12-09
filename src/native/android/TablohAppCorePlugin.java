package com.altabloh.app;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.FirebaseApp;
import com.google.firebase.analytics.FirebaseAnalytics;
import com.google.firebase.crashlytics.FirebaseCrashlytics;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.perf.FirebasePerformance;
import com.google.firebase.perf.metrics.Trace;

@CapacitorPlugin(name="TablohAppCore", permissions={@Permission(alias="notifications",strings={Manifest.permission.POST_NOTIFICATIONS})})
public class TablohAppCorePlugin extends Plugin {
    @Override public void load() {
        AppCoreFuelPriceNotice.createChannel(getContext());
        if(Build.VERSION.SDK_INT>=26){
            NotificationManager nm=(NotificationManager)getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if(nm!=null){
                String[] ids={"tabloh-maintenance-v1","tabloh-reminders-v1","tabloh-alerts-v1","tabloh-updates-v1"};
                String[] names={"الصيانة / Maintenance","التذكيرات / Reminders","التنبيهات / Alerts","التحديثات / Updates"};
                for(int i=0;i<ids.length;i++){
                    NotificationChannel ch=new NotificationChannel(ids[i],names[i],i==2?NotificationManager.IMPORTANCE_HIGH:NotificationManager.IMPORTANCE_DEFAULT);
                    ch.enableVibration(i!=3);ch.setDescription("3al-Tabloh · "+names[i]);nm.createNotificationChannel(ch);
                }
            }
        }
    }
    @PluginMethod public void updateNotificationStatus(PluginCall call){
        JSObject out=new JSObject();
        out.put("allowed",AppCoreManagedNotifications.allowed(getContext()));
        out.put("subscription",AppCoreManagedNotifications.status());
        if(Build.VERSION.SDK_INT>=26){
            NotificationManager nm=getContext().getSystemService(NotificationManager.class);
            NotificationChannel channel=nm==null?null:nm.getNotificationChannel("tabloh-updates-v1");
            if(channel!=null)out.put("importance",channel.getImportance());
        }
        call.resolve(out);
    }
    @PluginMethod public void openUpdateChannel(PluginCall call){
        if(Build.VERSION.SDK_INT<26){call.reject("Channel settings unavailable");return;}
        Intent intent=new Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
            .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getContext().getPackageName())
            .putExtra(android.provider.Settings.EXTRA_CHANNEL_ID,"tabloh-updates-v1");
        try{getActivity().startActivity(intent);call.resolve();}
        catch(android.content.ActivityNotFoundException ex){call.reject("Channel settings unavailable");}
    }
    private static final java.util.concurrent.atomic.AtomicBoolean UPDATE_BUSY = new java.util.concurrent.atomic.AtomicBoolean();
    private static final java.util.concurrent.ExecutorService UPDATE_EXEC = java.util.concurrent.Executors.newSingleThreadExecutor();
    private static final String UPDATE_PACKAGE = "com.altabloh.app";

    private String singleSigner(android.content.pm.PackageInfo info) throws Exception {
        if(info==null)throw new IllegalStateException("Package unavailable");
        android.content.pm.Signature[] signatures;
        if(Build.VERSION.SDK_INT>=28){
            if(info.signingInfo==null||info.signingInfo.hasMultipleSigners())throw new IllegalStateException("Unsupported signing configuration");
            signatures=info.signingInfo.getApkContentsSigners();
        }else signatures=info.signatures;
        if(signatures==null||signatures.length!=1)throw new IllegalStateException("Missing signer");
        byte[] digest=java.security.MessageDigest.getInstance("SHA-256").digest(signatures[0].toByteArray());
        StringBuilder hex=new StringBuilder(64);
        for(byte b:digest)hex.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
        return hex.toString();
    }
    private long packageVersion(android.content.pm.PackageInfo info){
        return Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;
    }
    private static final String UPDATE_CACHE = "appcore-update-private";
    private static final String UPDATE_RECEIPT = "appcore-verified-apk-v1";
    private static volatile DownloadSnapshot activeDownload;

    private static final class DownloadSnapshot {
        final String sha;
        final int code,revision,size;
        volatile long transferred;
        volatile String status="downloading";
        DownloadSnapshot(String sha,int code,int revision,int size) {
            this.sha=sha;this.code=code;this.revision=revision;this.size=size;
        }
        boolean matches(String digest,int versionCode,int releaseRevision,int total) {
            return sha.equals(digest)&&code==versionCode&&revision==releaseRevision&&size==total;
        }
    }

    private static String receipt(String sha,int code,int revision,int size){
        return sha+":"+code+":"+revision+":"+size;
    }

    @PluginMethod public void verifiedUpdateDownloadStatus(PluginCall call){
        String sha=call.getString("sha256");
        Integer code=call.getInt("code"),revision=call.getInt("revision"),size=call.getInt("size");
        if(!AppCoreApkTransfer.digest(sha)||code==null||code<1||revision==null||revision<1||
            size==null||size<1||size>AppCoreApkTransfer.MAX_BYTES){call.reject("Invalid release identity");return;}
        Context context=getContext().getApplicationContext();
        JSObject out=new JSObject();out.put("total",size);out.put("sha256",sha);
        DownloadSnapshot active=activeDownload;
        if(active!=null&&active.matches(sha,code,revision,size)&&(!"ready".equals(active.status)||new java.io.File(new java.io.File(context.getCacheDir(),UPDATE_CACHE),sha+".apk").length()==size)){
            out.put("status",active.status);out.put("downloaded",active.transferred);call.resolve(out);return;
        }
        java.io.File file=new java.io.File(new java.io.File(context.getCacheDir(),UPDATE_CACHE),sha+".apk");
        long count=file.isFile()?Math.min(size,file.length()):0;
        boolean ready=count==size&&receipt(sha,code,revision,size).equals(
            context.getSharedPreferences(UPDATE_RECEIPT,Context.MODE_PRIVATE).getString("verified",""));
        out.put("status",ready?"ready":count>0?"partial":"idle");
        out.put("downloaded",count);
        call.resolve(out);
    }

    @PluginMethod public void downloadVerifiedUpdate(PluginCall call){
        String url=call.getString("url"),sha=call.getString("sha256"),signer=call.getString("signerSha256"),version=call.getString("version");
        Integer code=call.getInt("code"),size=call.getInt("size"),revision=call.getInt("revision");
        if(!Boolean.TRUE.equals(call.getBoolean("confirm"))||url==null||!AppCoreApkTransfer.digest(sha)||!AppCoreApkTransfer.digest(signer)||version==null||version.isEmpty()||version.length()>50||code==null||code<1||size==null||size<1||size>AppCoreApkTransfer.MAX_BYTES||revision==null||revision<1){call.reject("Invalid or unconfirmed release");return;}
        if(!UPDATE_BUSY.compareAndSet(false,true)){call.reject("Update download busy");return;}
        Context context=getContext().getApplicationContext();
        AppCoreUpdateDownloadService.Lease lease=AppCoreUpdateDownloadService.request(context);
        DownloadSnapshot state=new DownloadSnapshot(sha,code,revision,size);
        activeDownload=state;
        UPDATE_EXEC.execute(()->{
            java.io.File file=null;
            try{
                if(!lease.await())throw new IllegalStateException("Background transfer unavailable");
                if(!UPDATE_PACKAGE.equals(context.getPackageName()))throw new IllegalStateException("Wrong package");
                PackageManager pm=context.getPackageManager();
                int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
                android.content.pm.PackageInfo installed=pm.getPackageInfo(UPDATE_PACKAGE,flags);
                if(code<=packageVersion(installed)||!signer.equals(singleSigner(installed)))throw new IllegalStateException("Wrong version or signer");
                java.net.URI uri=java.net.URI.create(url);
                if(!AppCoreApkTransfer.initialUrl(uri))throw new IllegalStateException("Wrong download URL");
                requirePublishedUpdate(url,sha,signer,version,code,size,revision,packageVersion(installed));
                SharedPreferences cached=context.getSharedPreferences(UPDATE_RECEIPT,Context.MODE_PRIVATE);
                cached.edit().remove("verified").apply();
                java.io.File dir=new java.io.File(context.getCacheDir(),UPDATE_CACHE);
                if(!dir.isDirectory()&&!dir.mkdirs())throw new java.io.IOException("Update cache unavailable");
                file=new java.io.File(dir,sha+".apk");
                java.io.File[] old=dir.listFiles();
                if(old!=null)for(java.io.File item:old)if(!item.equals(file)&&item.isFile()&&item.getName().matches("[a-f0-9]{64}[.]apk"))item.delete();
                final long[] last={-1000};
                AppCoreApkTransfer.Progress progress=(downloaded,total)->{
                    if(lease.closed)throw new java.util.concurrent.CancellationException("Background transfer stopped");
                    state.transferred=downloaded;
                    state.status=downloaded==total?"verifying":"downloading";
                    long now=android.os.SystemClock.elapsedRealtime();
                    if(downloaded!=0&&downloaded!=total&&now-last[0]<250)return;
                    last[0]=now;JSObject event=new JSObject();event.put("downloaded",downloaded);event.put("total",total);event.put("sha256",sha);
                    try{notifyListeners("updateDownloadProgress",event);}catch(RuntimeException detached){/* UI may be gone. */}
                };
                for(int attempt=0;;attempt++){
                    if(lease.closed)throw new java.util.concurrent.CancellationException("Background transfer stopped");
                    try{AppCoreApkTransfer.download(uri,file,size,sha,progress);break;}
                    catch(java.io.IOException interrupted){
                        if(lease.closed||attempt>=3||!AppCoreApkTransfer.canRetry(interrupted))throw interrupted;
                        state.status="waiting";
                        Thread.sleep((2L<<attempt)*1000L);
                        state.status="downloading";
                    }
                }
                try{
                    android.content.pm.PackageInfo archive=pm.getPackageArchiveInfo(file.getAbsolutePath(),flags);
                    if(archive==null||!UPDATE_PACKAGE.equals(archive.packageName)||packageVersion(archive)!=code||!version.equals(archive.versionName)||!signer.equals(singleSigner(archive))||file.length()!=size||!sha.equals(AppCoreApkTransfer.sha256(file)))throw new IllegalStateException("APK identity verification failed");
                }catch(Exception invalid){file.delete();throw invalid;}
                requirePublishedUpdate(url,sha,signer,version,code,size,revision,packageVersion(installed));
                if(lease.closed)throw new IllegalStateException("Background transfer stopped");
                cached.edit().putString("verified",receipt(sha,code,revision,size)).commit();
                state.status="ready";
                JSObject result=new JSObject();result.put("verified",true);result.put("sha256",sha);result.put("code",code);result.put("size",size);
                try{call.resolve(result);}catch(RuntimeException detached){/* Verified state remains queryable. */}
            }catch(Exception e){
                state.transferred=file==null?0:Math.min(size,file.length());
                state.status="failed";
                call.reject("Update download or verification failed");
            }finally{
                AppCoreUpdateDownloadService.finish(context,lease);
                UPDATE_BUSY.set(false);
            }
        });
    }

    // Isolated FileProvider: only the private APK cache is shareable, never user backups.
    public static class UpdateFileProvider extends androidx.core.content.FileProvider {}

    private void requirePublishedUpdate(String url,String sha,String signer,String version,int code,int size,int revision,long installedCode) throws Exception {
        if(!correctProject())throw new IllegalStateException("Wrong update project");
        com.google.firebase.firestore.DocumentSnapshot d=com.google.android.gms.tasks.Tasks.await(
            com.google.firebase.firestore.FirebaseFirestore.getInstance().collection("simpleReleases")
                .document("altabloh_android_production").get(com.google.firebase.firestore.Source.SERVER),
            12,java.util.concurrent.TimeUnit.SECONDS);
        if(!d.exists()||!Long.valueOf(2).equals(d.getLong("schemaVersion"))||
            !"altabloh".equals(d.getString("projectId"))||!"android".equals(d.getString("platform"))||
            !"production".equals(d.getString("channel"))||!"published".equals(d.getString("state"))||
            !"optional".equals(d.getString("mode"))||!Boolean.FALSE.equals(d.getBoolean("stopped"))||
            !Long.valueOf(revision).equals(d.getLong("revision"))||!Long.valueOf(code).equals(d.getLong("versionCode"))||
            !Long.valueOf(size).equals(d.getLong("size"))||!url.equals(d.getString("url"))||
            !sha.equals(d.getString("sha256"))||!signer.equals(d.getString("signerSha256"))||
            !version.equals(d.getString("versionName")))throw new IllegalStateException("Update policy changed");
        Long available=d.getLong("availableAt"),minimum=d.getLong("minimumVersion");
        if(available==null||available<0||available>System.currentTimeMillis()||minimum==null||minimum<0||
            minimum>installedCode||code<=installedCode)throw new IllegalStateException("Update unavailable");
    }

    @PluginMethod public void installVerifiedUpdate(PluginCall call){
        String url=call.getString("url"),sha=call.getString("sha256"),signer=call.getString("signerSha256"),version=call.getString("version");
        Integer code=call.getInt("code"),size=call.getInt("size"),revision=call.getInt("revision");
        if(!Boolean.TRUE.equals(call.getBoolean("confirm"))||url==null||!AppCoreApkTransfer.digest(sha)||
            !AppCoreApkTransfer.digest(signer)||version==null||version.isEmpty()||version.length()>50||
            code==null||code<1||size==null||size<1||size>AppCoreApkTransfer.MAX_BYTES||revision==null||revision<1){call.reject("Invalid or unconfirmed release");return;}
        if(!UPDATE_BUSY.compareAndSet(false,true)){call.reject("Update operation busy");return;}
        Context context=getContext().getApplicationContext();
        UPDATE_EXEC.execute(()->{
            boolean handedToUi=false;
            try{
                if(!UPDATE_PACKAGE.equals(context.getPackageName())||!AppCoreApkTransfer.initialUrl(java.net.URI.create(url)))throw new IllegalStateException("Wrong update identity");
                PackageManager pm=context.getPackageManager();
                int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
                android.content.pm.PackageInfo installed=pm.getPackageInfo(UPDATE_PACKAGE,flags);
                long installedCode=packageVersion(installed);
                if(code<=installedCode||!signer.equals(singleSigner(installed)))throw new IllegalStateException("Wrong version or signer");
                java.io.File file=new java.io.File(new java.io.File(context.getCacheDir(),UPDATE_CACHE),sha+".apk");
                if(!file.isFile()||file.length()!=size||!sha.equals(AppCoreApkTransfer.sha256(file)))throw new IllegalStateException("APK must be downloaded and verified again");
                android.content.pm.PackageInfo archive=pm.getPackageArchiveInfo(file.getAbsolutePath(),flags);
                if(archive==null||!UPDATE_PACKAGE.equals(archive.packageName)||packageVersion(archive)!=code||
                    !version.equals(archive.versionName)||!signer.equals(singleSigner(archive)))throw new IllegalStateException("APK identity verification failed");
                // Native server read prevents a direct bridge invocation from skipping the policy.
                requirePublishedUpdate(url,sha,signer,version,code,size,revision,installedCode);
                android.app.Activity activity=getActivity();
                if(activity==null)throw new IllegalStateException("No foreground activity");
                activity.runOnUiThread(()->{
                    try{
                        if(activity.isFinishing()||activity.isDestroyed()||!activity.hasWindowFocus())throw new IllegalStateException("App not in foreground");
                        JSObject out=new JSObject();
                        if(Build.VERSION.SDK_INT>=26&&!pm.canRequestPackageInstalls()){
                            Intent settings=new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                android.net.Uri.parse("package:"+UPDATE_PACKAGE));
                            activity.startActivity(settings);
                            out.put("status","permission_required");
                        }else{
                            android.net.Uri content=androidx.core.content.FileProvider.getUriForFile(context,UPDATE_PACKAGE+".appcore.update",file);
                            Intent install=new Intent(Intent.ACTION_VIEW);
                            install.setDataAndType(content,"application/vnd.android.package-archive");
                            install.setClipData(android.content.ClipData.newRawUri("APK",content));
                            install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            activity.startActivity(install);
                            out.put("status","installer_opened");
                        }
                        // Android owns the confirmation and result. Never claim installation succeeded.
                        call.resolve(out);
                    }catch(Exception e){call.reject("Could not open Android installer");}
                    finally{UPDATE_BUSY.set(false);}
                });
                handedToUi=true;
            }catch(Exception e){call.reject("Update policy or package verification failed");}
            finally{if(!handedToUi)UPDATE_BUSY.set(false);}
        });
    }

    @Override protected void handleOnResume(){
        super.handleOnResume();AppCoreUpdateNotice.lifecycle(this,true);
    }
    @Override protected void handleOnPause(){
        AppCoreUpdateNotice.lifecycle(this,false);super.handleOnPause();
    }
    @Override protected void handleOnDestroy(){
        AppCoreUpdateNotice.lifecycle(this,false);super.handleOnDestroy();
    }
    void signalUpdateNotice(){notifyListeners("appcoreUpdateNotice",new JSObject(),true);}
    void signalFuelPrices(){notifyListeners("appcoreFuelPrices",new JSObject(),false);}
    @PluginMethod public void updateNoticeLanguage(PluginCall call){
        AppCoreUpdateNotice.language(getContext(),call.getString("language"));call.resolve();
    }
    @PluginMethod public void readUpdateNotice(PluginCall call){
        Context c=getContext().getApplicationContext();
        boolean consume=Boolean.TRUE.equals(call.getBoolean("consume"));
        AppCoreUpdateNotice.language(c,call.getString("language"));
        UPDATE_EXEC.execute(()->{JSObject out=new JSObject();out.put("code",AppCoreUpdateNotice.read(c,consume));call.resolve(out);});
    }

    private String takeNotificationRoute(Intent intent) {
        if(intent==null)return null;
        String route=intent.getStringExtra("tabloh_notification_route");
        if(route==null)route=intent.getStringExtra("route");
        intent.removeExtra("tabloh_notification_route");intent.removeExtra("route");
        if(route==null||route.length()>240)return null;
        if(route.matches("#/(home|maintenance|odometer|cars|tools|settings/(drivers|notifications|about|fuel)|module/cockpit)")||route.matches("#/cars/[a-zA-Z0-9._%-]+(\\?tab=docs)?"))return route;
        return null;
    }
    @PluginMethod public void consumeNotificationRoute(PluginCall call) {
        String route=takeNotificationRoute(getActivity().getIntent());JSObject out=new JSObject();if(route!=null)out.put("route",route);call.resolve(out);
    }
    @Override protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if(intent!=null&&AppCoreUpdateNotice.ACTION.equals(intent.getAction()))signalUpdateNotice();
        String route=takeNotificationRoute(intent);
        if(route!=null){JSObject data=new JSObject();data.put("route",route);notifyListeners("notificationRoute",data,true);}
    }

    private SharedPreferences prefs() { return getContext().getSharedPreferences("appcore_diagnostics_v1",Context.MODE_PRIVATE); }
    private boolean correctProject() { return "appcore-2026".equals(FirebaseApp.getInstance().getOptions().getProjectId()); }
    @PluginMethod public void diagnosticsStatus(PluginCall call) {
        JSObject out=new JSObject(); out.put("enabled",prefs().getBoolean("enabled",false)); call.resolve(out);
    }
    @PluginMethod public void diagnostics(PluginCall call) {
        Boolean enabled=call.getBoolean("enabled");
        if(enabled==null || !Boolean.TRUE.equals(call.getBoolean("confirm"))){call.reject("Confirmation required");return;}
        try {
            if(!correctProject() || !prefs().edit().putBoolean("enabled",enabled).commit()) throw new IllegalStateException();
            FirebaseAnalytics.getInstance(getContext()).setAnalyticsCollectionEnabled(enabled);
            FirebaseCrashlytics.getInstance().setCrashlyticsCollectionEnabled(enabled);
            FirebasePerformance.getInstance().setPerformanceCollectionEnabled(enabled);
            JSObject out=new JSObject();out.put("enabled",enabled);call.resolve(out);
        } catch(Exception ex) {
            prefs().edit().putBoolean("enabled",false).commit();
            try{FirebaseAnalytics.getInstance(getContext()).setAnalyticsCollectionEnabled(false);}catch(Exception ignored){}
            try{FirebaseCrashlytics.getInstance().setCrashlyticsCollectionEnabled(false);}catch(Exception ignored){}
            try{FirebasePerformance.getInstance().setPerformanceCollectionEnabled(false);}catch(Exception ignored){}
            call.reject("Diagnostics unavailable");
        }
    }
    private boolean notificationAllowed() {return Build.VERSION.SDK_INT<33 || ContextCompat.checkSelfPermission(getContext(),Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED;}
    @PluginMethod public void testNotifications(PluginCall call) {
        Boolean enabled=call.getBoolean("enabled");
        if(enabled==null||!Boolean.TRUE.equals(call.getBoolean("confirm"))){call.reject("Confirmation required");return;}
        if(enabled&&!notificationAllowed()){requestPermissionForAlias("notifications",call,"notificationPermission");return;}
        subscribe(call,enabled);
    }
    @PermissionCallback private void notificationPermission(PluginCall call){if(notificationAllowed())subscribe(call,true);else call.reject("Permission denied");}
    private void subscribe(PluginCall call,boolean enable){
        try{
            if(!correctProject())throw new IllegalStateException();
            FirebaseMessaging messaging=FirebaseMessaging.getInstance();
            Trace trace=null;
            if(prefs().getBoolean("enabled",false))try{trace=FirebasePerformance.getInstance().newTrace("appcore_test_topic_request");trace.start();}catch(Exception ignored){}
            final Trace measured=trace;
            (enable?messaging.subscribeToTopic("altabloh_test"):messaging.unsubscribeFromTopic("altabloh_test")).addOnCompleteListener(task->{
                if(measured!=null)try{measured.stop();}catch(Exception ignored){}
                if(task.isSuccessful()){JSObject out=new JSObject();out.put("subscribed",enable);call.resolve(out);}else call.reject("FCM request failed");
            });
        }catch(Exception ex){call.reject("FCM unavailable");}
    }
    @PluginMethod public void managedNotifications(PluginCall call) {
        if(!Boolean.TRUE.equals(call.getBoolean("confirm"))){call.reject("Confirmation required");return;}
        // Older pages may still call the old switch. There is no app-level disable.
        if(Boolean.FALSE.equals(call.getBoolean("enabled"))){
            JSObject out=new JSObject();out.put("status","system_settings");call.resolve(out);return;
        }
        if(Build.VERSION.SDK_INT>=33&&!notificationAllowed()){
            requestPermissionForAlias("notifications",call,"managedNotificationPermission");return;
        }
        managedChoice(call);
    }
    @PermissionCallback private void managedNotificationPermission(PluginCall call){managedChoice(call);}
    private void managedChoice(PluginCall call){
        try{AppCoreManagedNotifications.request(getContext(),androidVersion(),state->{JSObject out=new JSObject();out.put("status",state);call.resolve(out);});}
        catch(Exception ex){call.reject("Notification subscription unavailable");}
    }
    @PluginMethod public void managedNotificationHeartbeat(PluginCall call){
        try{AppCoreManagedNotifications.heartbeat(getContext(),androidVersion());call.resolve();}catch(Exception ex){call.reject("Notification subscription unavailable");}
    }

    @PluginMethod public void checkAttestation(PluginCall call) {
        if(!Boolean.TRUE.equals(call.getBoolean("confirm"))){call.reject("Confirmation required");return;}
        try{AppCoreRegistry.checkAttestation(getContext(),result->{JSObject out=new JSObject();out.put("result",result);call.resolve(out);});}catch(Exception ex){call.reject("App Check unavailable");}
    }
    @PluginMethod public void registryHeartbeat(PluginCall call) {
        try { AppCoreRegistry.heartbeat(getContext(),androidVersion());call.resolve(); }catch(Exception ex){call.reject("Registration unavailable");}
    }
    private int androidVersion() throws Exception {
        android.content.pm.PackageInfo info=getContext().getPackageManager().getPackageInfo(getContext().getPackageName(),0);
        long v=android.os.Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;
        if(v<1||v>2100000000L)throw new IllegalStateException();return (int)v;
    }
    @PluginMethod public void registryStatus(PluginCall call) {
        JSObject out=new JSObject();out.put("enabled",AppCoreRegistry.enabled(getContext()));out.put("deletePending",AppCoreRegistry.deletionPending(getContext()));call.resolve(out);
    }
    @PluginMethod public void registryConsent(PluginCall call) {
        Boolean enabled=call.getBoolean("enabled");
        if(enabled==null||!Boolean.TRUE.equals(call.getBoolean("confirm"))){call.reject("Confirmation required");return;}
        try{AppCoreRegistry.consent(getContext(),enabled,androidVersion(),result->{JSObject out=new JSObject();out.put("result",result);call.resolve(out);});}catch(Exception ex){call.reject("Registration unavailable");}
    }
}
