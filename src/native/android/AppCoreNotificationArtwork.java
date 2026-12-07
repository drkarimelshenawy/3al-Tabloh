package com.altabloh.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/** Android status bar uses a transparent alpha mask; the expanded card can show the official round color mark. */
final class AppCoreNotificationArtwork {
    static NotificationCompat.Builder apply(Context c,NotificationCompat.Builder builder){
        builder.setColor(ContextCompat.getColor(c,R.color.tabloh_notification_accent));
        try{
            Drawable logo=ContextCompat.getDrawable(c,R.drawable.brand_splash_logo);
            if(logo==null)logo=c.getApplicationInfo().loadIcon(c.getPackageManager());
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
