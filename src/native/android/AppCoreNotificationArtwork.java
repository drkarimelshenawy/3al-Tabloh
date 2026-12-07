package com.altabloh.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/** Android status bar uses a transparent alpha mask; the notification card uses the same icon as the installed app. */
final class AppCoreNotificationArtwork {
    static NotificationCompat.Builder apply(Context c,NotificationCompat.Builder builder){
        builder.setColor(ContextCompat.getColor(c,R.color.tabloh_notification_accent));
        try{
            // Prefer the actual launcher icon, not the artwork from the opening screen.
            Drawable logo=null;
            try { logo=c.getPackageManager().getApplicationIcon(c.getPackageName()); }
            catch(android.content.pm.PackageManager.NameNotFoundException | RuntimeException unavailable) { /* Use the bundled brand. */ }
            if(logo==null)logo=ContextCompat.getDrawable(c,R.drawable.brand_splash_logo);
            if(logo==null)return builder;
            logo=logo.mutate();
            final int size=128;
            Bitmap bitmap=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
            logo.setBounds(0,0,size,size);
            logo.draw(new Canvas(bitmap));
            builder.setLargeIcon(bitmap);
        }catch(RuntimeException ignored){/* A missing optional large mark cannot block a notification. */}
        return builder;
    }
}
