package com.altabloh.app.smart.launchers;
import android.app.Activity;
import android.os.Bundle;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.altabloh.app.SmartLauncherRegistry;

/** QA-only fixture copied into the feature exclusively by --lab-launcher. */
public final class LabLauncherActivity extends Activity {
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
        TextView text=new TextView(this);text.setText("QA launcher: confirm UI readiness manually");
        Button ready=new Button(this);ready.setText("Mark ready");
        ready.setOnClickListener(v->{SmartLauncherRegistry.markReady(this,"qa-launcher");text.setText("Ready");});
        Button close=new Button(this);close.setText("Close");close.setOnClickListener(v->finish());
        layout.addView(text);layout.addView(ready);layout.addView(close);setContentView(layout);
    }
}
