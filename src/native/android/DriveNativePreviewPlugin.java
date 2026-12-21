package com.altabloh.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Explicit experimental entry, never a HOME intent or a replacement for OPEN_DRIVE. */
@CapacitorPlugin(name="DriveNativePreview")
public final class DriveNativePreviewPlugin extends Plugin {
    @PluginMethod public void open(PluginCall call) {
        getActivity().runOnUiThread(()->{
            try {
                if(getActivity().isFinishing()||getActivity().isDestroyed()){
                    call.reject("preview-unavailable");return;
                }
                Uri url=Uri.parse(getBridge().getWebView().getUrl());
                if(!"https".equals(url.getScheme())||!"localhost".equals(url.getHost())||
                        !"/cockpit/index.html".equals(url.getPath())||!"drive".equals(url.getQueryParameter("mode"))){
                    call.reject("drive-only");return;
                }
                Intent intent=new Intent(getActivity(),DriveModeActivity.class);
                intent.putExtra("language","ar".equals(call.getString("language"))?"ar":"en");
                intent.putExtra("immersive",Boolean.TRUE.equals(call.getBoolean("immersive",true)));
                intent.putExtra("cutoutSide",DriveNativeDisplayPolicy.side(call.getInt("cutoutSide",0)));
                intent.putExtra("cutoutDp",DriveNativeDisplayPolicy.manualDp(call.getInt("cutoutDp",32)));
                getActivity().startActivity(intent);call.resolve();
            } catch(RuntimeException error){call.reject("preview-unavailable");}
        });
    }
}
