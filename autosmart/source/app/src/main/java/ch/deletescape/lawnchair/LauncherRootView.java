package ch.deletescape.lawnchair;

import android.content.Context;
import android.graphics.Rect;
import android.os.Build;
import android.util.AttributeSet;

public class LauncherRootView extends InsettableFrameLayout {

    public LauncherRootView(Context context, AttributeSet attrs) {
        super(context,attrs);
    }

    @Override
    @SuppressWarnings("deprecation")
    public android.view.WindowInsets onApplyWindowInsets(android.view.WindowInsets insets) {
        if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets bars=insets.getInsets(android.view.WindowInsets.Type.systemBars());
            android.graphics.Insets cutout=insets.getInsets(android.view.WindowInsets.Type.displayCutout());
            android.graphics.Insets ime=insets.getInsets(android.view.WindowInsets.Type.ime());
            applySafeInsets(new Rect(bars.left,Math.max(bars.top,cutout.top),bars.right,
                    Math.max(Math.max(bars.bottom,cutout.bottom),ime.bottom)),cutout.left,cutout.right);
            return android.view.WindowInsets.CONSUMED;
        }
        if (Build.VERSION.SDK_INT >= 28) {
            android.view.DisplayCutout cutout=insets.getDisplayCutout();
            applySafeInsets(new Rect(insets.getSystemWindowInsetLeft(),
                    Math.max(insets.getSystemWindowInsetTop(),cutout==null?0:cutout.getSafeInsetTop()),
                    insets.getSystemWindowInsetRight(),
                    Math.max(insets.getSystemWindowInsetBottom(),cutout==null?0:cutout.getSafeInsetBottom())),
                    cutout==null?0:cutout.getSafeInsetLeft(),cutout==null?0:cutout.getSafeInsetRight());
            return insets.consumeSystemWindowInsets();
        }
        return super.onApplyWindowInsets(insets);
    }

    private void applySafeInsets(Rect system,int cutoutLeft,int cutoutRight) {
        Context context=getContext();
        boolean landscape=getResources().getConfiguration().orientation
                == android.content.res.Configuration.ORIENTATION_LANDSCAPE;
        int manual=Math.round(CarThemeDisplaySettings.manualDp(context)
                *getResources().getDisplayMetrics().density);
        int[] sides=CarDisplayPolicy.safeSides(landscape,CarThemeDisplaySettings.sideMode(context),manual,
                system.left,system.right,cutoutLeft,cutoutRight);
        Rect safe=new Rect(sides[0],system.top,sides[1],system.bottom);
        if(!mInsets.equals(safe)){
            // Insets propagate to the content, not to the wallpaper/background drawing.
            setInsets(safe);
            Launcher.getLauncher(context).onInsetsChanged(safe);
        }
    }

    @Override protected boolean fitSystemWindows(Rect insets) {
        applySafeInsets(insets,0,0);
        return true;
    }
}
