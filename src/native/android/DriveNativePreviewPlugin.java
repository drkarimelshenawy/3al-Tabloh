package com.altabloh.app;

import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Explicit Drive-only entry. Keep the existing Activity resumed until services are extracted. */
@CapacitorPlugin(name="DriveNativePreview")
public final class DriveNativePreviewPlugin extends Plugin {
    private DriveNativeDashboard dashboard;
    private long generation;
    private void setMapHost(android.widget.FrameLayout host){
        com.getcapacitor.PluginHandle handle=getBridge().getPlugin("TablohNavigation");
        if(handle!=null&&handle.getInstance() instanceof TablohNavigationPlugin){
            TablohNavigationPlugin navigation=(TablohNavigationPlugin)handle.getInstance();
            try{navigation.setDriveNativeMapHost(host);}
            catch(RuntimeException unavailable){
                android.util.Log.w("DriveNativePreview","Map surface transfer unavailable",unavailable);
                try{navigation.setDriveNativeMapHost(null);}catch(RuntimeException ignored){}
            }
        }
    }
    private boolean isDrive(){
        try{
            Uri url=Uri.parse(getBridge().getWebView().getUrl());
            return "https".equals(url.getScheme())&&"localhost".equals(url.getAuthority())&&
                "/cockpit/index.html".equals(url.getPath())&&"drive".equals(url.getQueryParameter("mode"));
        }catch(RuntimeException e){return false;}
    }
    @PluginMethod public void open(PluginCall call) {
        getActivity().runOnUiThread(()->{
            try {
                if(getActivity().isFinishing()||getActivity().isDestroyed()||!isDrive()){call.reject("drive-only");return;}
                if(dashboard!=null&&dashboard.isShowing()){call.reject("preview-already-open");return;}
                final long token=++generation;
                final DriveNativeDashboard next=new DriveNativeDashboard(getActivity(),"ar".equals(call.getString("language")),
                    Boolean.TRUE.equals(call.getBoolean("immersive",true)),DriveNativeDisplayPolicy.side(call.getInt("cutoutSide",0)),
                    DriveNativeDisplayPolicy.manualDp(call.getInt("cutoutDp",32)),new DriveNativeDashboard.Events(){
                    public void action(String action,String id){if(isDrive()){JSObject e=new JSObject();e.put("action",action);e.put("id",id);notifyListeners("nativeWidgetAction",e);}}
                    public void mapHost(android.widget.FrameLayout host){if(token==generation)setMapHost(host);}
                    public void closed(){if(token==generation){setMapHost(null);dashboard=null;notifyListeners("nativeWidgetClosed",new JSObject());}}
                });
                next.initialTheme(call.getString("themeId",""));dashboard=next;next.showDashboard();call.resolve();
            }catch(RuntimeException error){closeDashboard();call.reject("preview-unavailable");}
        });
    }
    @PluginMethod public void update(PluginCall call){
        getActivity().runOnUiThread(()->{
            if(dashboard==null||!dashboard.isShowing()||!isDrive()){closeDashboard();call.reject("preview-closed");return;}
            try{dashboard.accept(call.getData());call.resolve();}catch(RuntimeException e){closeDashboard();call.reject("preview-update-failed");}
        });
    }
    @PluginMethod public void close(PluginCall call){getActivity().runOnUiThread(()->{closeDashboard();call.resolve();});}
    private void closeDashboard(){if(dashboard!=null){DriveNativeDashboard old=dashboard;dashboard=null;old.dismiss();}}
    @Override protected void handleOnPause(){closeDashboard();super.handleOnPause();}
    @Override protected void handleOnDestroy(){closeDashboard();super.handleOnDestroy();}
}
