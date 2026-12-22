package com.altabloh.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Dialog;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.*;
import android.widget.*;
import org.json.JSONObject;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.Locale;

/** Native renderer hosted in a dialog on the existing service-owning Activity.
 * The WebView stays resumed; neither this view nor the adapter creates a sensor session. */
final class DriveNativeDashboard extends Dialog {
    interface Events { void action(String action,String id); void closed(); }
    private final Activity activity; private final Events events;
    private final boolean ar,immersive,layoutOnly; private final int side,offset;
    private final SharedPreferences prefs;
    private final Handler timer=new Handler(Looper.getMainLooper());
    private final EnumMap<DriveNativeLayout.Kind,TextView> values=new EnumMap<>(DriveNativeLayout.Kind.class);
    private final ArrayDeque<DriveNativeLayout> undo=new ArrayDeque<>();
    private DriveNativeLayout saved,layout;
    private DriveNativeLayout.Kind selected;
    private boolean landscape,editing,guard;
    private long heartbeat,speedAt,rpmAt,mediaAt,tripAt;
    private double speed=Double.NaN,rpm=Double.NaN,distance=Double.NaN,duration=Double.NaN;
    private String speedSource="",mediaId="",mediaTitle="",tripPhase="";
    private boolean playing,canPlay,canPause,canNext;
    private LinearLayout root,tools;private Grid grid;
    private TextView status; private Button edit,play,next;
    private AlertDialog chooser;
    private final Runnable tick=new Runnable(){public void run(){if(isShowing()){refresh();timer.postDelayed(this,500);}}};
    DriveNativeDashboard(Activity a,boolean ar,boolean immersive,int side,int offset,Events events){
        this(a,ar,immersive,side,offset,events,false);
    }
    /** Only the independent QA app can open an offline, non-driving layout editor. */
    DriveNativeDashboard(Activity a,boolean ar,boolean immersive,int side,int offset,Events events,boolean parkedQaConfirmation){
        super(a,android.R.style.Theme_Material_NoActionBar);
        this.activity=a;this.ar=ar;this.immersive=immersive;this.side=side;this.offset=offset;this.events=events;
        layoutOnly=DriveNativeLiveState.qaLayoutEditor(a.getPackageName(),parkedQaConfirmation);
        prefs=a.getSharedPreferences("drive-native-layout-v1",Activity.MODE_PRIVATE);
        setOnDismissListener(d->{timer.removeCallbacks(tick);if(chooser!=null)chooser.dismiss();events.closed();});
        setCanceledOnTouchOutside(false);
    }
    private String t(String a,String b){return ar?a:b;}
    private int dp(float n){return Math.round(n*activity.getResources().getDisplayMetrics().density);}
    private String key(){return landscape?"landscape":"portrait";}
    private void load(){saved=DriveNativeLayout.decode(prefs.getString(key(),null),landscape);layout=saved;selected=null;undo.clear();editing=false;}
    void showDashboard(){
        landscape=activity.getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;load();
        root=new LinearLayout(activity);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(0xff081320);
        root.setLayoutDirection(ar?View.LAYOUT_DIRECTION_RTL:View.LAYOUT_DIRECTION_LTR);
        LinearLayout top=new LinearLayout(activity);top.setGravity(Gravity.CENTER_VERTICAL);
        TextView title=label(layoutOnly?t("اختبار توزيع الويدجت","QA widget layout editor"):t("درايف مود Native • تجريبي","Drive Mode Native • experimental"),18);
        top.addView(title,new LinearLayout.LayoutParams(0,-2,1));
        edit=button(t("تعديل","Edit"),()->{if(editing){cancelEdit();return;}if(allowed()){editing=true;selected=null;undo.clear();render();}});
        top.addView(edit);top.addView(button(t("رجوع","Back"),this::dismiss));root.addView(top);
        status=label("",13);root.addView(status);
        tools=new LinearLayout(activity);tools.setOrientation(LinearLayout.VERTICAL);
        LinearLayout first=new LinearLayout(activity),second=new LinearLayout(activity);
        addTool(first,t("إضافة","Add"),()->library(false));addTool(first,t("استبدال","Replace"),()->library(true));
        addTool(first,t("حذف","Remove"),()->{if(selected!=null){DriveNativeLayout.Kind old=selected;selected=null;change(layout.remove(old));}});
        addTool(second,t("تراجع","Undo"),()->{if(!undo.isEmpty()&&allowed()){layout=undo.pop();selected=null;render();}});
        addTool(second,t("إعادة ضبط","Reset"),()->change(DriveNativeLayout.defaults(landscape)));
        addTool(second,t("حفظ","Save"),()->{
            if(!allowed())return;
            if(prefs.edit().putString(key(),layout.encode()).commit()){saved=layout;editing=false;selected=null;undo.clear();render();}
            else Toast.makeText(activity,t("تعذر الحفظ، حاول مرة أخرى","Could not save; try again"),Toast.LENGTH_SHORT).show();
        });
        addTool(second,t("إلغاء","Cancel"),this::cancelEdit);
        tools.addView(first);tools.addView(second);root.addView(tools);
        grid=new Grid();root.addView(grid,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(root);show();
        Window w=getWindow();if(w!=null){
            w.setLayout(-1,-1);w.setStatusBarColor(0xff081320);w.setNavigationBarColor(0xff081320);
            if(Build.VERSION.SDK_INT>=28){WindowManager.LayoutParams p=w.getAttributes();p.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;w.setAttributes(p);}
            if(Build.VERSION.SDK_INT>=30){w.setDecorFitsSystemWindows(false);WindowInsetsController c=w.getInsetsController();if(c!=null){c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);if(immersive)c.hide(WindowInsets.Type.systemBars());else c.show(WindowInsets.Type.systemBars());}}
            else w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|(immersive?View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY:0));
        }
        root.setOnApplyWindowInsetsListener((v,i)->{
            int l=i.getSystemWindowInsetLeft(),r=i.getSystemWindowInsetRight(),a=i.getSystemWindowInsetTop(),b=i.getSystemWindowInsetBottom();
            if(Build.VERSION.SDK_INT>=30){android.graphics.Insets x=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.mandatorySystemGestures());l=x.left;r=x.right;a=x.top;b=x.bottom;}
            int cl=0,cr=0;if(Build.VERSION.SDK_INT>=28&&i.getDisplayCutout()!=null){android.view.DisplayCutout c=i.getDisplayCutout();cl=c.getSafeInsetLeft();cr=c.getSafeInsetRight();a=Math.max(a,c.getSafeInsetTop());b=Math.max(b,c.getSafeInsetBottom());}
            int[] sides=DriveNativeDisplayPolicy.safeSides(landscape,side,dp(offset),l,r,cl,cr);
            root.setPadding(sides[0]+dp(6),a+dp(4),sides[1]+dp(6),b+dp(4));return i;
        });
        root.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,orr,ob)->{
            boolean next=activity.getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;
            if(next!=landscape){landscape=next;if(chooser!=null)chooser.dismiss();load();render();root.requestApplyInsets();}
        });
        root.requestApplyInsets();if(layoutOnly)editing=true;render();timer.post(tick);
    }
    private TextView label(String s,int size){TextView v=new TextView(activity);v.setText(s);v.setTextSize(size);v.setTextColor(Color.WHITE);v.setGravity(Gravity.CENTER);return v;}
    private Button button(String s,Runnable action){Button b=new Button(activity);b.setText(s);b.setAllCaps(false);b.setOnClickListener(v->action.run());return b;}
    private void addTool(LinearLayout row,String title,Runnable action){Button b=button(title,()->{if(allowed()&&editing)action.run();});b.setMinWidth(0);b.setMinimumWidth(0);b.setTextSize(12);row.addView(b,new LinearLayout.LayoutParams(0,-2,1));}
    private boolean allowed(){
        if(!isShowing()||activity.isFinishing()||activity.isDestroyed())return false;
        if(layoutOnly)return true; // explicitly confirmed, QA design-only; no live driving controls
        return DriveNativeLiveState.editable(guard,isShowing(),System.currentTimeMillis(),heartbeat,speed,speedAt,speedSource);
    }
    private void cancelEdit(){if(!editing)return;editing=false;layout=saved;selected=null;undo.clear();if(chooser!=null)chooser.dismiss();render();}
    private void change(DriveNativeLayout next){if(!editing||!allowed()||next==layout)return;if(undo.size()>=20)undo.removeLast();undo.push(layout);layout=next;render();}
    private String name(DriveNativeLayout.Kind k){switch(k){case CLOCK:return t("الساعة","Clock");case SPEED:return t("السرعة","Speed");case MAP:return t("الملاحة","Navigation");case MEDIA:return t("الموسيقى","Media");case TRIP:return t("الرحلة","Trip");case OBD:return "RPM / OBD";default:return k.name();}}
    private void library(boolean replace){
        if(!editing||!allowed()||(replace&&selected==null))return;
        ArrayList<DriveNativeLayout.Kind> items=new ArrayList<>();ArrayList<String> titles=new ArrayList<>();
        for(DriveNativeLayout.Kind k:DriveNativeLayout.Kind.values()){
            boolean present=layout.find(k)!=null;
            if((replace&&k!=selected)||(!replace&&!present)){
                items.add(k);titles.add(name(k)+(present?t(" • تبديل"," • Swap"):""));
            }
        }
        if(items.isEmpty()){Toast.makeText(activity,t("كل الويدجت مضافة","All widgets are present"),Toast.LENGTH_SHORT).show();return;}
        chooser=new AlertDialog.Builder(activity).setTitle(t("مكتبة الويدجت","Widget library")).setItems(titles.toArray(new String[0]),(d,i)->{
            if(!allowed()||!editing)return;
            DriveNativeLayout.Kind target=items.get(i);
            DriveNativeLayout next=replace?(layout.find(target)!=null?layout.swap(selected,target):layout.replace(selected,target)):layout.add(target);
            if(next==layout)Toast.makeText(activity,t("لا توجد مساحة كافية","No free space"),Toast.LENGTH_SHORT).show();
            else{selected=items.get(i);change(next);}
        }).setNegativeButton(t("إلغاء","Cancel"),null).create();chooser.show();
    }
    private void render(){
        tools.setVisibility(editing?View.VISIBLE:View.GONE);grid.removeAllViews();values.clear();play=null;next=null;
        for(DriveNativeLayout.Card c:layout.cards()){
            LinearLayout box=new LinearLayout(activity);box.setOrientation(LinearLayout.VERTICAL);box.setGravity(Gravity.CENTER);
            GradientDrawable bg=new GradientDrawable();bg.setColor(0xff162a3b);bg.setCornerRadius(dp(10));bg.setStroke(dp(2),selected==c.kind&&editing?0xfffac56c:0xff31495d);box.setBackground(bg);
            box.setPadding(dp(3),dp(2),dp(3),dp(2));box.addView(label(name(c.kind),13));
            if(c.kind==DriveNativeLayout.Kind.CLOCK){TextClock clock=new TextClock(activity);clock.setTextColor(Color.WHITE);clock.setTextSize(20);clock.setGravity(Gravity.CENTER);box.addView(clock);}
            else {
                TextView val=label("—",c.kind==DriveNativeLayout.Kind.SPEED||c.kind==DriveNativeLayout.Kind.OBD?22:14);val.setMaxLines(2);box.addView(val);values.put(c.kind,val);
                if(c.kind==DriveNativeLayout.Kind.MEDIA&&!editing&&!layoutOnly){LinearLayout controls=new LinearLayout(activity);play=button("▶",()->mediaAction(playing?"pause":"play"));next=button("⏭",()->mediaAction("next"));play.setMinimumHeight(dp(44));next.setMinimumHeight(dp(44));controls.addView(play,new LinearLayout.LayoutParams(0,dp(48),1));controls.addView(next,new LinearLayout.LayoutParams(0,dp(48),1));next.setContentDescription(t("التالي","Next"));box.addView(controls,new LinearLayout.LayoutParams(-1,-2));}
            }
            if(editing){TextView hint=label("↘",12);box.addView(hint);box.setOnTouchListener(new View.OnTouchListener(){
                float x,y;boolean resize;
                public boolean onTouch(View v,MotionEvent e){
                    if(!allowed())return false;
                    switch(e.getActionMasked()){
                        case MotionEvent.ACTION_DOWN:x=e.getRawX();y=e.getRawY();resize=e.getX()>v.getWidth()*.72f&&e.getY()>v.getHeight()*.65f;v.getParent().requestDisallowInterceptTouchEvent(true);return true;
                        case MotionEvent.ACTION_MOVE:return true;
                        case MotionEvent.ACTION_UP:
                            int dx=Math.round((e.getRawX()-x)*12/Math.max(1,grid.getWidth())),dy=Math.round((e.getRawY()-y)*12/Math.max(1,grid.getHeight()));
                            selected=c.kind;
                            if(dx==0&&dy==0){render();return true;}
                            DriveNativeLayout.Card target=resize?new DriveNativeLayout.Card(c.kind,c.x,c.y,Math.max(2,c.w+dx),Math.max(2,c.h+dy)):new DriveNativeLayout.Card(c.kind,c.x+dx,c.y+dy,c.w,c.h);
                            DriveNativeLayout n=resize?layout.place(target):layout.moveOrSwap(target);
                            if(n==layout){Toast.makeText(activity,t("المكان غير متاح","Position unavailable"),Toast.LENGTH_SHORT).show();render();}else change(n);return true;
                        case MotionEvent.ACTION_CANCEL:return true;
                        default:return true;
                    }
                }
            });}
            grid.addView(box,new ViewGroup.LayoutParams(-1,-1));
        }
        edit.setText(editing?t("إلغاء","Cancel"):t("تعديل","Edit"));refresh();grid.requestLayout();
    }
    void accept(JSONObject data){
        if(layoutOnly)return; // never consume live or synthetic telemetry in the QA editor
        heartbeat=System.currentTimeMillis();guard=data.optBoolean("guard",false);
        JSONObject s=data.optJSONObject("speed"),o=data.optJSONObject("rpm"),m=data.optJSONObject("media"),tr=data.optJSONObject("trip");
        speed=s==null?Double.NaN:s.optDouble("value",Double.NaN);speedAt=s==null?0:s.optLong("at",0);speedSource=s==null?"":s.optString("source","");
        rpm=o==null?Double.NaN:o.optDouble("value",Double.NaN);rpmAt=o==null?0:o.optLong("at",0);
        mediaId=m==null?"":limited(m.optString("id",""),80);mediaTitle=m==null?"":limited(m.optString("title",""),120);mediaAt=m==null?0:m.optLong("at",0);
        playing=m!=null&&m.optBoolean("playing");canPlay=m!=null&&m.optBoolean("canPlay");canPause=m!=null&&m.optBoolean("canPause");canNext=m!=null&&m.optBoolean("canNext");
        tripPhase=tr==null?"":limited(tr.optString("phase",""),16);distance=tr==null?Double.NaN:tr.optDouble("distanceM",Double.NaN);duration=tr==null?Double.NaN:tr.optDouble("durationMs",Double.NaN);tripAt=tr==null?0:tr.optLong("at",0);
        refresh();
    }
    private String limited(String s,int n){return s.substring(0,Math.min(n,s.length()));}
    private void refresh(){
        if(root==null)return;long now=System.currentTimeMillis();boolean current=DriveNativeLiveState.fresh(now,heartbeat,2500);
        if(editing&&!allowed()){cancelEdit();return;}
        edit.setEnabled(allowed());
        if(layoutOnly){
            status.setText(editing?t("اسحب الكارت أو الحافة ↘ ثم احفظ • اختبار فقط","Drag card or corner ↘, then save • QA only")
                :t("معاينة تصميم فقط • لا توجد بيانات قيادة حية","Layout preview only • No live driving data"));
            for(DriveNativeLayout.Kind kind:DriveNativeLayout.Kind.values())put(kind,t("معاينة","Preview"));
            return;
        }
        status.setText(editing?t("اسحب الكارت أو الحافة ↘ ثم احفظ","Drag card or corner ↘, then save"):allowed()?t("متوقف • التعديل متاح","Parked • editing available"):t("التعديل مقفل حتى قراءة توقف حديثة","Editing locked until a fresh parked reading"));
        put(DriveNativeLayout.Kind.SPEED,current&&DriveNativeLiveState.fresh(now,speedAt,"obd".equals(speedSource)?3500:5000)&&DriveNativeLiveState.number(speed,360)?Math.round(speed)+" km/h · "+speedSource.toUpperCase(Locale.ROOT):"—");
        put(DriveNativeLayout.Kind.OBD,current&&DriveNativeLiveState.fresh(now,rpmAt,5000)&&DriveNativeLiveState.number(rpm,20000)?Math.round(rpm)+" RPM":"—");
        put(DriveNativeLayout.Kind.MAP,t("الملاحة في الوضع الأصلي","Navigation in original mode"));
        boolean media=current&&DriveNativeLiveState.fresh(now,mediaAt,6000)&&!mediaId.isEmpty();
        put(DriveNativeLayout.Kind.MEDIA,media?(mediaTitle.isEmpty()?t("مشغّل متصل","Connected player"):mediaTitle):t("لا توجد جلسة حديثة","No recent session"));
        if(play!=null){play.setText(media&&playing?"Ⅱ":"▶");play.setEnabled(media&&(playing?canPause:canPlay));play.setContentDescription(playing?t("إيقاف مؤقت","Pause"):t("تشغيل","Play"));}
        if(next!=null)next.setEnabled(media&&canNext);
        boolean trip=current&&DriveNativeLiveState.fresh(now,tripAt,6000);
        put(DriveNativeLayout.Kind.TRIP,trip&&DriveNativeLiveState.number(distance,1e9)&&DriveNativeLiveState.number(duration,1e12)?String.format(Locale.ROOT,"%.1f km · %d min",distance/1000,(long)(duration/60000)):trip&&"idle".equals(tripPhase)?t("لا توجد رحلة","No trip"):"—");
    }
    private void put(DriveNativeLayout.Kind k,String value){TextView v=values.get(k);if(v!=null&&!value.contentEquals(v.getText()))v.setText(value);}
    private void mediaAction(String a){long now=System.currentTimeMillis();if(!layoutOnly&&!editing&&DriveNativeLiveState.fresh(now,heartbeat,2500)&&DriveNativeLiveState.fresh(now,mediaAt,6000)&&!mediaId.isEmpty()&&("next".equals(a)&&canNext||"play".equals(a)&&!playing&&canPlay||"pause".equals(a)&&playing&&canPause))events.action(a,mediaId);}
    private final class Grid extends ViewGroup{
        Grid(){super(DriveNativeDashboard.this.activity);}
        private int edge(int i,int n){return (int)((long)i*n/12);}
        @Override protected void onMeasure(int ws,int hs){int w=MeasureSpec.getSize(ws),h=MeasureSpec.getSize(hs);setMeasuredDimension(w,h);int g=Math.min(dp(3),Math.min(w,h)/48);for(int i=0;i<getChildCount();i++){DriveNativeLayout.Card c=layout.cards().get(i);getChildAt(i).measure(MeasureSpec.makeMeasureSpec(Math.max(0,edge(c.x+c.w,w)-edge(c.x,w)-2*g),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(Math.max(0,edge(c.y+c.h,h)-edge(c.y,h)-2*g),MeasureSpec.EXACTLY));}}
        @Override protected void onLayout(boolean changed,int l,int t,int r,int b){int w=r-l,h=b-t,g=Math.min(dp(3),Math.min(w,h)/48);for(int i=0;i<getChildCount();i++){DriveNativeLayout.Card c=layout.cards().get(i);View v=getChildAt(i);int x=edge(c.x,w)+g,y=edge(c.y,h)+g;v.layout(x,y,x+v.getMeasuredWidth(),y+v.getMeasuredHeight());}}
    }
}
