package ch.deletescape.lawnchair;

import android.app.Application;

import ch.deletescape.lawnchair.preferences.PreferenceImpl;
import ch.deletescape.lawnchair.preferences.PreferenceProvider;

public class App extends Application {

     @Override
    public void onCreate() {
        super.onCreate();

        PreferenceProvider.INSTANCE.init(new PreferenceImpl(this));
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            registerActivityLifecycleCallbacks(new ActivityLifecycleCallbacks() {
                @Override public void onActivityPostCreated(android.app.Activity activity, android.os.Bundle state) {
                    if (activity instanceof Launcher || activity instanceof BlankActivity
                            || activity instanceof ch.deletescape.lawnchair.kustomsupport.AutoFinishTransparentActivity) return;
                    android.view.View content = activity.findViewById(android.R.id.content);
                    if (content == null) return;
                    final int l = content.getPaddingLeft(), t = content.getPaddingTop();
                    final int r = content.getPaddingRight(), b = content.getPaddingBottom();
                    androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(content, (v, insets) -> {
                        androidx.core.graphics.Insets bars = insets.getInsets(
                                androidx.core.view.WindowInsetsCompat.Type.systemBars()
                                | androidx.core.view.WindowInsetsCompat.Type.displayCutout());
                        v.setPadding(l + bars.left, t + bars.top, r + bars.right, b + bars.bottom);
                        return insets;
                    });
                    androidx.core.view.ViewCompat.requestApplyInsets(content);
                }
                @Override public void onActivityCreated(android.app.Activity a, android.os.Bundle b) {}
                @Override public void onActivityStarted(android.app.Activity a) {}
                @Override public void onActivityResumed(android.app.Activity a) {}
                @Override public void onActivityPaused(android.app.Activity a) {}
                @Override public void onActivityStopped(android.app.Activity a) {}
                @Override public void onActivitySaveInstanceState(android.app.Activity a, android.os.Bundle b) {}
                @Override public void onActivityDestroyed(android.app.Activity a) {}
            });
        }
    }
}
