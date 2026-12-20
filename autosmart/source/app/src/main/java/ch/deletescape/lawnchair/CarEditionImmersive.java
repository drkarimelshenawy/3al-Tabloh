package ch.deletescape.lawnchair;

import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;

/** Full-screen only for the AutoSmart launcher window; Android keeps edge-swipe access. */
final class CarEditionImmersive {
    private CarEditionImmersive() {}

    @SuppressWarnings("deprecation")
    static void apply(Window window) {
        boolean showStatus=CarThemeDisplaySettings.showStatus(window.getContext());
        if(Build.VERSION.SDK_INT>=28){
            WindowManager.LayoutParams attrs=window.getAttributes();
            int cutoutMode=Build.VERSION.SDK_INT>=30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            if(attrs.layoutInDisplayCutoutMode!=cutoutMode){
                attrs.layoutInDisplayCutoutMode=cutoutMode;
                window.setAttributes(attrs);
            }
        }
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                window.setDecorFitsSystemWindows(false);
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.navigationBars());
                if(showStatus)controller.show(WindowInsets.Type.statusBars());
                else controller.hide(WindowInsets.Type.statusBars());
                window.getDecorView().requestApplyInsets();
                return;
            }
        }

        View decor = window.getDecorView();
        int flags = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION;
        int current=decor.getSystemUiVisibility();
        if(showStatus)current &= ~View.SYSTEM_UI_FLAG_FULLSCREEN;
        else flags |= View.SYSTEM_UI_FLAG_FULLSCREEN;
        decor.setSystemUiVisibility(current | flags);
        decor.requestApplyInsets();
    }
}
