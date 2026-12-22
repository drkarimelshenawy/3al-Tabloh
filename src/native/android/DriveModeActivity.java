package com.altabloh.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;

/** Parked-only foundation preview. No independent GPS, routing, OBD or media sessions. */
public final class DriveModeActivity extends Activity {
    private static final int BG=0xff0b1422, PANEL=0xff17283a, FG=0xffedf5ff, MUTED=0xffb6c8da;
    private boolean landscape, immersive, ar;
    private int cutoutSide, cutoutDp;
    private LinearLayout root;
    private DriveNativeDashboard standalone;
    private DriveNativeArt art;
    private DriveNativeThemeCatalog.Spec theme;
    private DriveNativeDesign.Resolved palette;
    private int dp(float n) { return Math.round(n*getResources().getDisplayMetrics().density); }
    private String t(String arabic,String english) { return ar?arabic:english; }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        TablohStartupDiagnostics.install(this);
        String language=getIntent().getStringExtra("language");
        ar="ar".equals(language==null?getResources().getConfiguration().getLocales().get(0).getLanguage():language);
        immersive=getIntent().getBooleanExtra("immersive",true);
        cutoutSide=DriveNativeDisplayPolicy.side(getIntent().getIntExtra("cutoutSide",0));
        cutoutDp=DriveNativeDisplayPolicy.manualDp(getIntent().getIntExtra("cutoutDp",32));
        landscape=getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;
        if (Build.VERSION.SDK_INT>=28) {
            WindowManager.LayoutParams p=getWindow().getAttributes();
            p.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
        art=new DriveNativeArt(this);loadAppearance();
        root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        root.setBackground(art.background(theme,palette)); root.setLayoutDirection(ar?View.LAYOUT_DIRECTION_RTL:View.LAYOUT_DIRECTION_LTR);
        root.setOnApplyWindowInsetsListener((view,insets)->{
            applyInsets(insets); return insets;
        });
        LinearLayout bar=new LinearLayout(this); bar.setGravity(Gravity.CENTER_VERTICAL);
        TextView title=text(t("درايف مود • المختبر","Drive Mode • QA Studio"),18,palette.ink);
        bar.addView(title,new LinearLayout.LayoutParams(0,-2,1));
        Button exit=new Button(this); exit.setText(t("رجوع","Back")); exit.setOnClickListener(v->finish());
        bar.addView(exit,new LinearLayout.LayoutParams(-2,-2));
        Button report=new Button(this); report.setText(t("التشخيص","Diagnostics"));
        report.setOnClickListener(v->TablohStartupDiagnostics.show(this)); bar.addView(report);
        Button widgets=new Button(this); widgets.setText(t("تخصيص الويدجت","Edit widgets"));
        widgets.setOnClickListener(v->{
            if(!DriveNativeLiveState.qaLayoutEditor(getPackageName(),true))return;
            new AlertDialog.Builder(this)
                .setTitle(t("اختبار التصميم أثناء التوقف","Parked layout test"))
                .setMessage(t("أكد إنك واقف بأمان. ده محرر تصميم فقط، مش وضع قيادة ولا فيه بيانات حية.",
                    "Confirm you are safely parked. This is a layout editor only, not a driving screen or live data."))
                .setNegativeButton(android.R.string.cancel,null)
                .setPositiveButton(t("متوقف • افتح المحرر","Parked • open editor"),(d,which)->openLayoutEditor())
                .show();
        });
        widgets.setEnabled(DriveNativeLiveState.qaLayoutEditor(getPackageName(),true));
        root.addView(bar,new LinearLayout.LayoutParams(-1,-2));
        TextView notice=text(t("للتجربة أثناء التوقف فقط. وظائف القيادة في الوضع الأصلي.",
                "Parked preview only. Driving functions remain in the original mode."),13,palette.muted);
        root.addView(notice,new LinearLayout.LayoutParams(-1,-2));
        root.addView(widgets,new LinearLayout.LayoutParams(-1,-2));
        if(DriveNativeLiveState.qaLayoutEditor(getPackageName(),true)){
            Button live=new Button(this);live.setText(t("فتح القيادة الحية","Open live Drive Mode"));
            live.setOnClickListener(v->{
                android.content.Intent target=new android.content.Intent()
                    .setClassName(getPackageName(),"com.altabloh.app.MainActivity")
                    .setAction("com.altabloh.app.action.OPEN_DRIVE")
                    .addFlags(android.content.Intent.FLAG_ACTIVITY_CLEAR_TOP|android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP);
                startActivity(target);finish();
            });
            root.addView(live,new LinearLayout.LayoutParams(-1,-2));
        }
        GridView grid=new GridView(readLayout());
        root.addView(grid,new LinearLayout.LayoutParams(-1,0,1));
        for(int i=0;i<root.getChildCount()-1;i++)updateChromeColors(root.getChildAt(i));
        setContentView(root); applyChrome(); root.requestApplyInsets();
    }
    private void openLayoutEditor(){
        if(!DriveNativeLiveState.qaLayoutEditor(getPackageName(),true)||isFinishing()||isDestroyed())return;
        if(standalone!=null&&standalone.isShowing())return;
        standalone=new DriveNativeDashboard(this,ar,immersive,cutoutSide,cutoutDp,
            new DriveNativeDashboard.Events(){
                public void action(String action,String id) {} // design-only, no live commands
                public void closed(){standalone=null;refreshPreview();}
            },true);
        standalone.showDashboard();
    }
    private void loadAppearance(){
        android.content.SharedPreferences prefs=getSharedPreferences("drive-native-layout-v1",MODE_PRIVATE);
        theme=DriveNativeThemeCatalog.get(prefs.getString(DriveNativeDesign.SELECTED,""));
        palette=new DriveNativeDesign.Resolved(theme,DriveNativeDesign.decode(prefs.getString(DriveNativeDesign.styleKey(theme.id,landscape),null)),
            (getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES);
    }
    private DriveNativeLayout readLayout(){
        return DriveNativeLayout.decode(getSharedPreferences("drive-native-layout-v1",MODE_PRIVATE).getString(DriveNativeDesign.layoutKey(theme.id,landscape),null),theme.layout(landscape));
    }
    private void refreshPreview(){
        if(root==null||isFinishing()||isDestroyed())return;
        int index=root.getChildCount()-1;
        if(index>=0&&root.getChildAt(index) instanceof GridView){
            loadAppearance();root.setBackground(art.background(theme,palette));root.removeViewAt(index);
            for(int i=0;i<root.getChildCount();i++)updateChromeColors(root.getChildAt(i));
            root.addView(new GridView(readLayout()),new LinearLayout.LayoutParams(-1,0,1));
        }
    }
    private void updateChromeColors(View v){
        if(v instanceof Button){((Button)v).setTextColor(palette.ink);((Button)v).setAllCaps(false);((Button)v).setTypeface(DriveNativeArt.typeface(palette.font));v.setBackground(art.panel(theme,palette,null,false,getResources().getDisplayMetrics().density));}
        else if(v instanceof TextView)((TextView)v).setTextColor(palette.ink);
        if(v instanceof ViewGroup){ViewGroup g=(ViewGroup)v;for(int i=0;i<g.getChildCount();i++)updateChromeColors(g.getChildAt(i));}
    }
    @Override protected void onResume(){super.onResume();if(root!=null)refreshPreview();}
    @Override protected void onPause(){
        if(standalone!=null&&standalone.isShowing())standalone.dismiss();
        super.onPause();
    }
    @Override protected void onDestroy(){
        if(standalone!=null&&standalone.isShowing())standalone.dismiss();
        super.onDestroy();
    }
    private TextView text(String value,int size,int color) {
        TextView v=new TextView(this); v.setText(value); v.setTextSize(size); v.setTextColor(color); v.setTypeface(DriveNativeArt.typeface(palette.font));
        v.setGravity(Gravity.CENTER_VERTICAL); return v;
    }
    private void applyChrome() {
        if(Build.VERSION.SDK_INT>=30) {
            WindowInsetsController controller=getWindow().getInsetsController();
            if(controller!=null){
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                if(immersive)controller.hide(WindowInsets.Type.systemBars());
                else controller.show(WindowInsets.Type.systemBars());
            }
            return;
        }
        int flags=View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        if(immersive) flags|=View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
        getWindow().getDecorView().setSystemUiVisibility(flags);
    }
    private void applyInsets(WindowInsets insets) {
        int left=insets.getSystemWindowInsetLeft(),right=insets.getSystemWindowInsetRight();
        int top=insets.getSystemWindowInsetTop(),bottom=insets.getSystemWindowInsetBottom();
        if(Build.VERSION.SDK_INT>=30){
            android.graphics.Insets visible=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            left=visible.left;right=visible.right;top=visible.top;bottom=visible.bottom;
            android.graphics.Insets gestures=insets.getInsets(WindowInsets.Type.mandatorySystemGestures());
            left=Math.max(left,gestures.left);right=Math.max(right,gestures.right);
            top=Math.max(top,gestures.top);bottom=Math.max(bottom,gestures.bottom);
        }
        int cl=0,cr=0;
        if(Build.VERSION.SDK_INT>=28 && insets.getDisplayCutout()!=null) {
            android.view.DisplayCutout c=insets.getDisplayCutout();
            cl=c.getSafeInsetLeft(); cr=c.getSafeInsetRight();
            top=Math.max(top,c.getSafeInsetTop()); bottom=Math.max(bottom,c.getSafeInsetBottom());
        }
        int[] sides=DriveNativeDisplayPolicy.safeSides(landscape,cutoutSide,dp(cutoutDp),left,right,cl,cr);
        root.setPadding(sides[0]+dp(8),top+dp(6),sides[1]+dp(8),bottom+dp(6));
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused); if(focused&&root!=null){applyChrome();root.requestApplyInsets();}
    }
    private String name(DriveNativeLayout.Kind k) {
        switch(k) {
            case CLOCK:return t("الساعة","Clock");
            case SPEED:return t("عداد السرعة","Speed");
            case MAP:return t("الملاحة","Navigation");
            case MEDIA:return t("الموسيقى","Media");
            case TRIP:return t("الرحلات","Trips");
            case OBD:return "OBD";
            case RPM:return "RPM";
            case ENGINE_TEMP:return t("حرارة المحرك","Coolant");
            case VOLTAGE:return t("الفولت","Voltage");
            case FUEL:return t("الوقود","Fuel");
            case VEHICLE:return t("المركبة","Vehicle");
            case WEATHER:return t("الطقس","Weather");
            case PRAYER:return t("الصلاة القادمة","Next prayer");
            case MAINTENANCE:return t("الصيانة","Maintenance");
            default:return kindLabel(k);
        }
    }
    private String kindLabel(DriveNativeLayout.Kind kind){return kind.name();}
    private View card(DriveNativeLayout.Kind kind) {
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);box.setPadding(dp(6),dp(4),dp(6),dp(4));
        box.setBackground(art.panel(theme,palette,kind,false,getResources().getDisplayMetrics().density));
        TextView label=text(name(kind),15,palette.ink);label.setGravity(Gravity.CENTER);box.addView(label);
        if(kind==DriveNativeLayout.Kind.SPEED||kind==DriveNativeLayout.Kind.RPM||kind==DriveNativeLayout.Kind.ENGINE_TEMP||kind==DriveNativeLayout.Kind.VOLTAGE||kind==DriveNativeLayout.Kind.FUEL){
            box.addView(new DriveNativeArt.Gauge(this,palette,palette.cardAccent(kind),kind),new LinearLayout.LayoutParams(-1,0,1));
        }else if(kind==DriveNativeLayout.Kind.CLOCK) {
            box.addView(new DriveNativeArt.Clock(this,palette,palette.cardAccent(kind),true),new LinearLayout.LayoutParams(-1,0,1));
        }else if(kind==DriveNativeLayout.Kind.VEHICLE){box.addView(art.vehicle(palette),new LinearLayout.LayoutParams(-1,0,1));}
        else {
            TextView state=text(t("في الوضع الأصلي","In original mode"),12,palette.muted);
            state.setGravity(Gravity.CENTER);box.addView(state);
        }
        return box;
    }
    /** Native host uses the same grid coordinates for measurement and rendering. */
    private final class GridView extends ViewGroup {
        final DriveNativeLayout layout;
        GridView(DriveNativeLayout layout) {super(DriveModeActivity.this);this.layout=layout;
            for(DriveNativeLayout.Card c:layout.cards())addView(card(c.kind),new LayoutParams(-1,-1));
        }
        private int edge(int index,int size,int total){return (int)((long)index*size/total);}
        private int gap(int width,int height){return Math.min(dp(3),Math.min(width,height)/48);}
        @Override protected void onMeasure(int widthSpec,int heightSpec){
            int w=MeasureSpec.getSize(widthSpec),h=MeasureSpec.getSize(heightSpec),g=gap(w,h);
            setMeasuredDimension(w,h);
            for(int i=0;i<getChildCount();i++){
                DriveNativeLayout.Card c=layout.cards().get(i);
                int cw=edge(c.x+c.w,w,12)-edge(c.x,w,12),ch=edge(c.y+c.h,h,12)-edge(c.y,h,12);
                getChildAt(i).measure(MeasureSpec.makeMeasureSpec(Math.max(0,cw-2*g),MeasureSpec.EXACTLY),
                    MeasureSpec.makeMeasureSpec(Math.max(0,ch-2*g),MeasureSpec.EXACTLY));
            }
        }
        @Override protected void onLayout(boolean changed,int l,int t,int r,int b){
            int w=r-l,h=b-t,g=gap(w,h);
            for(int i=0;i<getChildCount();i++){
                DriveNativeLayout.Card c=layout.cards().get(i);View child=getChildAt(i);
                int x=edge(c.x,w,12)+g,y=edge(c.y,h,12)+g;
                child.layout(x,y,x+child.getMeasuredWidth(),y+child.getMeasuredHeight());
            }
        }
    }
}
