package ch.deletescape.lawnchair.widget.car;

import android.content.Context;
import android.os.Bundle;
import android.widget.FrameLayout;
import android.widget.RemoteViews;
import ch.deletescape.lawnchair.LauncherAppWidgetHostView;
import ch.deletescape.lawnchair.LauncherAppWidgetProviderInfo;

/** Native launcher widget host: the original CellLayout and resize frame manage its size. */
public final class CarWidgetHostView extends LauncherAppWidgetHostView {
    private final CarWidgetSurface surface;
    private final CarData data;
    private final Runnable refresh;
    public CarWidgetHostView(Context context,int id,LauncherAppWidgetProviderInfo info,CarWidgetRegistry.Kind kind) {
        super(context);
        setAppWidget(id,info);
        int padding=(int)(2*getResources().getDisplayMetrics().density+.5f);
        setPadding(padding,padding,padding,padding);
        surface=new CarWidgetSurface(context,id,kind);
        data=CarData.get(context);
        refresh=surface::invalidate;
        addView(surface,new FrameLayout.LayoutParams(-1,-1));
    }
    public CarWidgetRegistry.Kind getWidgetKind(){return surface.widgetKind();}
    public void showWidgetEditor(){surface.showWidgetEditor();}
    @Override public void updateAppWidgetSize(Bundle options,int minWidth,int minHeight,int maxWidth,int maxHeight) {
        // These local IDs do not exist in the Android widget service.
        requestLayout();
    }
    @Override public void updateAppWidget(RemoteViews views) {
        // There is no remote process for this provider.
        if(surface!=null) surface.invalidate();
    }
    @Override protected void onAttachedToWindow(){super.onAttachedToWindow();if(data!=null)data.add(refresh);}
    @Override protected void onDetachedFromWindow(){if(data!=null)data.remove(refresh);super.onDetachedFromWindow();}
}
