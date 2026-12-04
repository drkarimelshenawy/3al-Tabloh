package com.altabloh.app;

import android.app.Notification;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSession;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.service.notification.StatusBarNotification;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.util.HashMap;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Experimental, foreground-only integration. No commands from background events. */
@CapacitorPlugin(name="TablohIntegration")
public final class TablohIntegrationPlugin extends Plugin {
    // All operations below execute on the activity UI thread.
    private boolean enabled, liveEnabled;
    private final Map<String, MediaSession.Token> tokens = new HashMap<>();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<MediaSession.Token, WatchedSession> watched = new HashMap<>();
    private MediaSessionManager observerManager;
    private boolean foreground=true;
    private final Runnable signal = () -> {
        if (foreground && liveEnabled) notifyListeners("mediaChanged", new JSObject());
    };
    private void changed() {
        if (!foreground || !liveEnabled) return;
        main.removeCallbacks(signal);
        main.postDelayed(signal,80);
    }
    private final class WatchedSession extends MediaController.Callback {
        final MediaController controller;
        boolean playing;
        long startedAt;
        WatchedSession(MediaController c) {
            controller=c;
            PlaybackState state=c.getPlaybackState();
            playing=state!=null&&state.getState()==PlaybackState.STATE_PLAYING;
            // Unknown start time for sessions already playing at registration.
            startedAt=0;
        }
        @Override public void onPlaybackStateChanged(PlaybackState state) {
            boolean nowPlaying=state!=null&&state.getState()==PlaybackState.STATE_PLAYING;
            if(nowPlaying&&!playing)startedAt=SystemClock.elapsedRealtime();
            playing=nowPlaying;
            changed();
        }
        @Override public void onMetadataChanged(MediaMetadata metadata) {changed();}
        @Override public void onSessionDestroyed() {
            if(watched.get(controller.getSessionToken())==this){
                watched.remove(controller.getSessionToken());
                try{controller.unregisterCallback(this);}catch(RuntimeException ignored){}
            }
            changed();
        }
    }
    private final MediaSessionManager.OnActiveSessionsChangedListener sessionListener = rows -> {
        if(!foreground || !liveEnabled || observerManager==null)return;
        try {reconcile(rows);} catch(RuntimeException unavailable){stopObservers();}
        changed();
    };
    // Same token-keyed registration and removal pattern as the Android Automotive media service.
    private void reconcile(List<MediaController> rows) {
        Map<MediaSession.Token,MediaController> next=new HashMap<>();
        if(rows!=null)for(MediaController c:rows)if(c!=null&&external(c)&&next.size()<16)next.put(c.getSessionToken(),c);
        for(MediaSession.Token token:new ArrayList<>(watched.keySet())){
            if(!next.containsKey(token)){
                WatchedSession old=watched.remove(token);
                try{old.controller.unregisterCallback(old);}catch(RuntimeException ignored){}
            }
        }
        for(Map.Entry<MediaSession.Token,MediaController> entry:next.entrySet()){
            if(watched.containsKey(entry.getKey()))continue;
            WatchedSession callback=new WatchedSession(entry.getValue());
            callback.controller.registerCallback(callback,main);
            watched.put(entry.getKey(),callback);
        }
    }
    private void observe(List<MediaController> rows) {
        if(!foreground||!liveEnabled)return;
        try {
            if(observerManager==null){
                MediaSessionManager manager=(MediaSessionManager)getContext().getSystemService(Context.MEDIA_SESSION_SERVICE);
                if(manager==null)return;
                manager.addOnActiveSessionsChangedListener(sessionListener,new ComponentName(getContext(),TablohMediaListenerService.class),main);
                observerManager=manager;
            }
            reconcile(rows);
        }catch(RuntimeException unavailable){stopObservers();}
    }
    private void stopObservers(){
        main.removeCallbacks(signal);
        MediaSessionManager manager=observerManager;observerManager=null;
        if(manager!=null)try{manager.removeOnActiveSessionsChangedListener(sessionListener);}catch(RuntimeException ignored){}
        for(WatchedSession w:watched.values())try{w.controller.unregisterCallback(w);}catch(RuntimeException ignored){}
        watched.clear();
    }
    @Override protected void handleOnPause(){foreground=false;stopObservers();super.handleOnPause();}
    @Override protected void handleOnResume(){super.handleOnResume();foreground=true;changed();}

    @PluginMethod public void startLab(PluginCall call) {
        getActivity().runOnUiThread(() -> { enabled=true; call.resolve(); });
    }
    @PluginMethod public void stopLab(PluginCall call) {
        getActivity().runOnUiThread(() -> { enabled=false; if(!liveEnabled)tokens.clear(); call.resolve(); });
    }
    @PluginMethod public void startLive(PluginCall call) {
        getActivity().runOnUiThread(() -> { liveEnabled=true; call.resolve(); });
    }
    @PluginMethod public void stopLive(PluginCall call) {
        getActivity().runOnUiThread(() -> { liveEnabled=false; if(!enabled)tokens.clear(); stopObservers(); call.resolve(); });
    }
    @Override protected void handleOnDestroy() {
        enabled=false; liveEnabled=false; tokens.clear(); stopObservers(); super.handleOnDestroy();
    }
    private boolean ready(PluginCall call) {
        if (!enabled && !liveEnabled) { call.reject("INTEGRATION_NOT_STARTED"); return false; }
        return true;
    }
    private List<MediaController> controllers() {
        MediaSessionManager manager=(MediaSessionManager)getContext().getSystemService(Context.MEDIA_SESSION_SERVICE);
        if (manager==null) throw new IllegalStateException("media-manager-unavailable");
        return manager.getActiveSessions(new ComponentName(getContext(),TablohMediaListenerService.class));
    }
    private boolean external(MediaController c) {
        return !getContext().getPackageName().equals(c.getPackageName())
                && !"com.altabloh.app".equals(c.getPackageName())
                && !"com.altabloh.app.qa".equals(c.getPackageName());
    }
    private String sessionId(MediaSession.Token token) {
        for (Map.Entry<String,MediaSession.Token> e:tokens.entrySet())
            if (e.getValue().equals(token)) return e.getKey();
        return UUID.randomUUID().toString();
    }
    private MediaController current(String id) {
        MediaSession.Token token=tokens.get(id);
        if (token==null) return null;
        for (MediaController c:controllers())
            if (external(c) && token.equals(c.getSessionToken())) return c;
        return null;
    }
    private static String bounded(CharSequence raw,int max) {
        if (raw==null) return "";
        String s=raw.toString();
        return s.length()>max?s.substring(0,max):s;
    }
    private static boolean flag(long actions,long mask) { return (actions&mask)!=0; }
    private String label(String pkg) {
        try {
            PackageManager pm=getContext().getPackageManager();
            return bounded(pm.getApplicationLabel(pm.getApplicationInfo(pkg,0)),120);
        } catch(Exception ignored) { return pkg; }
    }
    private JSObject describe(MediaController c,String id) {
        JSObject out=new JSObject();
        PlaybackState state=c.getPlaybackState();
        MediaMetadata m=c.getMetadata();
        long actions=state==null?0:state.getActions();
        int phase=state==null?PlaybackState.STATE_NONE:state.getState();
        long duration=m==null?-1:m.getLong(MediaMetadata.METADATA_KEY_DURATION);
        long position=state==null?-1:state.getPosition();
        if (position>=0 && phase==PlaybackState.STATE_PLAYING && state.getLastPositionUpdateTime()>0) {
            long delta=Math.max(0,SystemClock.elapsedRealtime()-state.getLastPositionUpdateTime());
            float speed=state.getPlaybackSpeed();
            if (Float.isFinite(speed) && speed>0) position+=(long)(delta*speed);
        }
        if (duration>0 && position>=0) position=Math.min(position,duration);
        String title=m==null?"":bounded(m.getText(MediaMetadata.METADATA_KEY_DISPLAY_TITLE),300);
        if (title.isEmpty() && m!=null) title=bounded(m.getText(MediaMetadata.METADATA_KEY_TITLE),300);
        out.put("id",id);out.put("packageName",c.getPackageName());out.put("label",label(c.getPackageName()));
        out.put("title",title);out.put("artist",m==null?"":bounded(m.getText(MediaMetadata.METADATA_KEY_ARTIST),200));
        out.put("mediaId",m==null?"":bounded(m.getText(MediaMetadata.METADATA_KEY_MEDIA_ID),300));
        WatchedSession observed=watched.get(c.getSessionToken());
        out.put("startedAt",observed==null?0:observed.startedAt);
        out.put("playing",phase==PlaybackState.STATE_PLAYING);
        out.put("paused",phase==PlaybackState.STATE_PAUSED);
        out.put("state",phase);out.put("duration",duration>0?duration:-1);out.put("position",position);
        // A toggle-only session is actionable only from a known, matching state.
        boolean toggle=flag(actions,PlaybackState.ACTION_PLAY_PAUSE);
        out.put("canPlay",flag(actions,PlaybackState.ACTION_PLAY) ||
                (toggle && (phase==PlaybackState.STATE_PAUSED || phase==PlaybackState.STATE_STOPPED)));
        out.put("canPause",flag(actions,PlaybackState.ACTION_PAUSE) ||
                (toggle && phase==PlaybackState.STATE_PLAYING));
        out.put("canNext",flag(actions,PlaybackState.ACTION_SKIP_TO_NEXT));
        out.put("canPrevious",flag(actions,PlaybackState.ACTION_SKIP_TO_PREVIOUS));
        out.put("canSeek",duration>0&&flag(actions,PlaybackState.ACTION_SEEK_TO));
        return out;
    }
    private void navigation(JSObject out) {
        JSArray rows=new JSArray();
        out.put("navigation",rows);
        try {
            StatusBarNotification[] active=TablohMediaListenerService.activeForLab();
            if (active==null) { out.put("navigationStatus","listener-not-connected"); return; }
            for (StatusBarNotification item:active) {
                if (item==null || rows.length()>=4) continue;
                Notification n=item.getNotification();
                if (n==null || !TablohIntegrationPolicy.navigationCandidate(item.getPackageName(),
                        n.category,item.isOngoing(),(n.flags&Notification.FLAG_GROUP_SUMMARY)!=0)) continue;
                Bundle extras=n.extras;
                if (extras==null) continue;
                // Read only documented text fields of allow-listed ongoing navigation notifications.
                JSObject row=new JSObject();
                row.put("packageName",item.getPackageName());row.put("label",label(item.getPackageName()));
                row.put("title",bounded(extras.getCharSequence(Notification.EXTRA_TITLE),300));
                row.put("text",bounded(extras.getCharSequence(Notification.EXTRA_TEXT),500));
                row.put("subText",bounded(extras.getCharSequence(Notification.EXTRA_SUB_TEXT),300));
                row.put("bigText",bounded(extras.getCharSequence(Notification.EXTRA_BIG_TEXT),600));
                row.put("postedAt",item.getPostTime());rows.put(row);
            }
            out.put("navigationStatus",rows.length()>0?"candidate-notifications":"no-compatible-notification");
        } catch(Exception unavailable) {
            out.put("navigation",new JSArray());out.put("navigationStatus","read-unavailable");
        }
    }
    @PluginMethod public void snapshot(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if(!ready(call)) return;
            JSObject out=new JSObject();JSArray rows=new JSArray();
            try {
                Map<String,MediaSession.Token> next=new HashMap<>();
                List<MediaController> active=controllers();
                observe(active);
                for (MediaController c:active) {
                    if (!external(c) || rows.length()>=16) continue;
                    String id=sessionId(c.getSessionToken());
                    try {rows.put(describe(c,id));next.put(id,c.getSessionToken());}
                    catch(SecurityException denied){throw denied;}
                    catch(RuntimeException unavailable){/* A broken provider cannot hide other valid sessions. */}
                }
                tokens.clear();tokens.putAll(next);out.put("access",true);out.put("sessions",rows);
                navigation(out);call.resolve(out);
            } catch(SecurityException denied) {
                stopObservers();tokens.clear();out.put("access",false);out.put("sessions",new JSArray());
                out.put("navigation",new JSArray());out.put("navigationStatus","permission-required");call.resolve(out);
            } catch(Exception e) { stopObservers();call.reject("INTEGRATION_SNAPSHOT_UNAVAILABLE"); }
        });
    }
    @PluginMethod public void artwork(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if(!ready(call)) return;
            try {
                MediaController c=current(call.getString("id"));
                if(c==null) {call.reject("SESSION_ENDED");return;}
                MediaMetadata m=c.getMetadata();Bitmap bitmap=null;
                if(m!=null) {
                    bitmap=m.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON);
                    if(bitmap==null) bitmap=m.getBitmap(MediaMetadata.METADATA_KEY_ART);
                    if(bitmap==null) bitmap=m.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
                }
                JSObject out=new JSObject();
                if(bitmap!=null && bitmap.getWidth()>0 && bitmap.getHeight()>0) {
                    double scale=Math.min(1.0,128.0/Math.max(bitmap.getWidth(),bitmap.getHeight()));
                    Bitmap small=Bitmap.createScaledBitmap(bitmap,Math.max(1,(int)(bitmap.getWidth()*scale)),Math.max(1,(int)(bitmap.getHeight()*scale)),true);
                    ByteArrayOutputStream bytes=new ByteArrayOutputStream();
                    if(small.compress(Bitmap.CompressFormat.JPEG,80,bytes)&&bytes.size()<=65536)
                        out.put("dataUrl","data:image/jpeg;base64,"+Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP));
                }
                call.resolve(out);
            } catch(Exception e) {call.reject("ARTWORK_UNAVAILABLE");}
        });
    }
    private static boolean toggle(MediaController c) {
        android.view.KeyEvent down=new android.view.KeyEvent(android.view.KeyEvent.ACTION_DOWN,android.view.KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE);
        android.view.KeyEvent up=new android.view.KeyEvent(android.view.KeyEvent.ACTION_UP,android.view.KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE);
        boolean accepted=c.dispatchMediaButtonEvent(down);
        c.dispatchMediaButtonEvent(up);
        return accepted;
    }
    @PluginMethod public void control(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if(!ready(call)) return;
            try {
                MediaController c=current(call.getString("id"));
                if(c==null){call.reject("SESSION_ENDED");return;}
                String action=call.getString("action","");
                if("open".equals(action)) {
                    Intent intent=getContext().getPackageManager().getLaunchIntentForPackage(c.getPackageName());
                    if(intent==null){call.reject("APP_NOT_LAUNCHABLE");return;}
                    getActivity().startActivity(intent);call.resolve();return;
                }
                PlaybackState state=c.getPlaybackState();
                if(state==null){call.reject("STATE_UNAVAILABLE");return;}
                long flags=state.getActions();MediaController.TransportControls ctrl=c.getTransportControls();
                switch(action) {
                    case "play":
                        if(state.getState()==PlaybackState.STATE_PLAYING){JSObject result=new JSObject();result.put("already",true);call.resolve(result);return;}
                        if(flag(flags,PlaybackState.ACTION_PLAY))ctrl.play();
                        else if(!(flag(flags,PlaybackState.ACTION_PLAY_PAUSE) &&
                                (state.getState()==PlaybackState.STATE_PAUSED || state.getState()==PlaybackState.STATE_STOPPED) && toggle(c))){call.reject("UNSUPPORTED_ACTION");return;}
                        break;
                    case "pause":
                        if(state.getState()==PlaybackState.STATE_PAUSED){JSObject result=new JSObject();result.put("already",true);call.resolve(result);return;}
                        if(flag(flags,PlaybackState.ACTION_PAUSE))ctrl.pause();
                        else if(!(flag(flags,PlaybackState.ACTION_PLAY_PAUSE) && state.getState()==PlaybackState.STATE_PLAYING && toggle(c))){call.reject("UNSUPPORTED_ACTION");return;}
                        break;
                    case "next": if(!flag(flags,PlaybackState.ACTION_SKIP_TO_NEXT)){call.reject("UNSUPPORTED_ACTION");return;}ctrl.skipToNext();break;
                    case "previous": if(!flag(flags,PlaybackState.ACTION_SKIP_TO_PREVIOUS)){call.reject("UNSUPPORTED_ACTION");return;}ctrl.skipToPrevious();break;
                    case "seek":
                        MediaMetadata m=c.getMetadata();
                        long target=TablohIntegrationPolicy.seekPosition(call.getLong("position"),m==null?-1:m.getLong(MediaMetadata.METADATA_KEY_DURATION));
                        if(target<0 || !flag(flags,PlaybackState.ACTION_SEEK_TO)){call.reject("INVALID_OR_UNSUPPORTED_SEEK");return;}
                        ctrl.seekTo(target);break;
                    default:call.reject("UNSUPPORTED_ACTION");return;
                }
                JSObject result=new JSObject();result.put("requested",true);call.resolve(result);
            } catch(SecurityException denied){stopObservers();tokens.clear();call.reject("NOTIFICATION_ACCESS_REQUIRED");}
            catch(Exception e){call.reject("MEDIA_COMMAND_UNAVAILABLE");}
        });
    }
    @PluginMethod public void permissionSettings(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if(!ready(call)) return;
            try {getActivity().startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));call.resolve();}
            catch(Exception e){call.reject("SETTINGS_UNAVAILABLE");}
        });
    }
    @PluginMethod public void openNavigation(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if(!ready(call)) return;
            String provider=call.getString("provider","");
            String pkg="maps".equals(provider)?TablohIntegrationPolicy.MAPS:
                "waze".equals(provider)?TablohIntegrationPolicy.WAZE:null;
            if(pkg==null){call.reject("UNSUPPORTED_PROVIDER");return;}
            try {
                Intent intent=getContext().getPackageManager().getLaunchIntentForPackage(pkg);
                if(intent==null){call.reject("NAVIGATION_APP_UNAVAILABLE");return;}
                getActivity().startActivity(intent);call.resolve();
            } catch(Exception e){call.reject("NAVIGATION_APP_UNAVAILABLE");}
        });
    }
    @PluginMethod public void navigate(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if(!ready(call)) return;
            String dest=TablohIntegrationPolicy.destination(call.getString("destination"));
            String provider=call.getString("provider","");
            if(dest==null){call.reject("INVALID_DESTINATION");return;}
            try {
                Intent intent;
                if("maps".equals(provider)) {
                    Uri url=Uri.parse("https://www.google.com/maps/dir/").buildUpon().appendQueryParameter("api","1")
                        .appendQueryParameter("destination",dest).appendQueryParameter("travelmode","driving")
                        .appendQueryParameter("dir_action","navigate").build();
                    intent=new Intent(Intent.ACTION_VIEW,url).setPackage(TablohIntegrationPolicy.MAPS);
                } else if("waze".equals(provider)) {
                    String[] coordinate = dest.split(",", -1);
                    boolean isCoordinate = false;
                    if (coordinate.length == 2) {
                        try {
                            double lat = Double.parseDouble(coordinate[0].trim());
                            double lon = Double.parseDouble(coordinate[1].trim());
                            isCoordinate = Double.isFinite(lat) && Double.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
                        } catch (NumberFormatException ignored) { /* Waze text search */ }
                    }
                    String value = isCoordinate ? coordinate[0].trim() + "," + coordinate[1].trim() : dest;
                    Uri url=Uri.parse("https://waze.com/ul").buildUpon().appendQueryParameter(isCoordinate ? "ll" : "q",value)
                        .appendQueryParameter("navigate","yes").build();
                    intent=new Intent(Intent.ACTION_VIEW,url).setPackage(TablohIntegrationPolicy.WAZE);
                } else if("device".equals(provider)) {
                    intent=Intent.createChooser(new Intent(Intent.ACTION_VIEW,Uri.parse("geo:0,0?q="+Uri.encode(dest))),null);
                } else {call.reject("UNSUPPORTED_PROVIDER");return;}
                getActivity().startActivity(intent);
                JSObject out=new JSObject();out.put("dispatched",true);call.resolve(out);
            } catch(Exception e){call.reject("NAVIGATION_APP_UNAVAILABLE");}
        });
    }
}
