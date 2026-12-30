package com.altabloh.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.File;

import java.io.FileOutputStream;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

/** Offline API 36 service-lifecycle fixture; no real release request or installer invocation. */
@RunWith(AndroidJUnit4.class)
public class AppCoreUpdateLifecycleTest {
    private static final String SHA="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    private static final String SIGNER="bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
    private static final int SIZE=4096, PREFIX=1024;
    @Test public void homeAndActivityClosureKeepForegroundLeaseAndDurablePrefix() throws Exception {
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("com.altabloh.app",context.getPackageName());
        ServiceInfo service=context.getPackageManager().getServiceInfo(new ComponentName(context,AppCoreUpdateDownloadService.class),0);
        assertFalse(service.exported);
        assertEquals(0,service.flags & ServiceInfo.FLAG_STOP_WITH_TASK);
        assertEquals(ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC,service.getForegroundServiceType());
        assertEquals(PackageManager.PERMISSION_GRANTED,context.getPackageManager().checkPermission("android.permission.FOREGROUND_SERVICE_DATA_SYNC",context.getPackageName()));

        File old=new File(new File(context.getCacheDir(),"appcore-update-private"),SHA+".apk");
        File durable=new File(new File(context.getFilesDir(),"appcore-update-private"),SHA+".apk");
        // Only the deliberately synthetic filenames within this fresh emulator are touched.
        old.delete();durable.delete();
        assertTrue(old.getParentFile().isDirectory()||old.getParentFile().mkdirs());
        try(FileOutputStream out=new FileOutputStream(old)){out.write(new byte[PREFIX]);out.getFD().sync();}
        assertEquals(PREFIX,TablohAppCorePlugin.savedBytes(context,SHA,SIZE));
        assertEquals(durable,AppCoreApkTransfer.adoptPartial(durable,old,SIZE));
        assertEquals(PREFIX,durable.length());assertFalse(old.exists());

        AppCoreUpdateDownloadService.Request request=new AppCoreUpdateDownloadService.Request(
            "https://github.com/drkarimelshenawy/AppCore/releases/download/fixture/signed.apk",SHA,SIGNER,"1.3.1",1030100,SIZE,987654);
        Intent serialized=new Intent();request.put(serialized);
        assertTrue(request.matches(AppCoreUpdateDownloadService.Request.read(serialized)));
        AtomicReference<AppCoreUpdateDownloadService.Lease> ref=new AtomicReference<>();
        ActivityScenario<MainActivity> scenario=null;
        try {
            scenario=ActivityScenario.launch(MainActivity.class);
            // Exercise the real foreground start path while the app is actually visible. No transfer
            // worker is enqueued: the fixture has no legitimate production release to request.
            scenario.onActivity(activity->ref.set(AppCoreUpdateDownloadService.request(activity,request)));
            AppCoreUpdateDownloadService.Lease lease=ref.get();
            assertNotNull(lease);assertTrue("foreground dataSync service must start",lease.await());
            AppCoreUpdateDownloadService.progress(context,lease,PREFIX,SIZE);
            try (ParcelFileDescriptor.AutoCloseInputStream in=new ParcelFileDescriptor.AutoCloseInputStream(
                 InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand("input keyevent KEYCODE_HOME"))){while(in.read()!=-1){}}
            SystemClock.sleep(1500);
            assertTrue(lease.active);assertFalse("HOME must not terminate transfer service",lease.closed);
            assertEquals(PREFIX,TablohAppCorePlugin.savedBytes(context,SHA,SIZE));
            scenario.close();scenario=null;
            SystemClock.sleep(1500);
            assertFalse("Activity destruction must not terminate transfer service",lease.closed);
            assertEquals(PREFIX,TablohAppCorePlugin.savedBytes(context,SHA,SIZE));
        } finally {
            if(scenario!=null)scenario.close();
            AppCoreUpdateDownloadService.finish(context,ref.get());
            durable.delete();old.delete();
        }
    }
}
