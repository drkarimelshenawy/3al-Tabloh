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
    interface Events { void action(String action,String id); void closed(); default void mapHost(FrameLayout host) {} }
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
    private String speedSource="",mediaId="",mediaTitle="",mediaArtist="",tripPhase="";
    private boolean playing,canPlay,canPause,canNext,canPrevious,canManage;
    private boolean navReady,navCanStart,navCanStop,navCanSearch;
    private String navPhase="",navInstruction="",navDistance="",navDestination="",navTrip="",navRevision="";
    private FrameLayout mapHost;
    private Button navSearch,navStart,navStop;
    private long navAt;
    private LinearLayout root,tools;private Grid grid;
    private TextView status; private Button edit,play,next,previous,tripManage,obdManage;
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
        setOnDismissListener(d->{timer.removeCallbacks(tick);if(chooser!=null)chooser.dismiss();events.mapHost(null);events.closed();});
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
        tools.setVisibility(editing?View.VISIBLE:View.GONE);
        if(mapHost!=null)events.mapHost(null);
        mapHost=null;navSearch=null;navStart=null;navStop=null;
        grid.removeAllViews();values.clear();play=null;next=null;previous=null;tripManage=null;obdManage=null;
        for(DriveNativeLayout.Card c:layout.cards()){
            LinearLayout box=new LinearLayout(activity);box.setOrientation(LinearLayout.VERTICAL);box.setGravity(Gravity.CENTER);
            GradientDrawable bg=new GradientDrawable();bg.setColor(0xff162a3b);bg.setCornerRadius(dp(10));bg.setStroke(dp(2),selected==c.kind&&editing?0xfffac56c:0xff31495d);box.setBackground(bg);
            box.setPadding(dp(3),dp(2),dp(3),dp(2));box.addView(label(name(c.kind),13));
            if(c.kind==DriveNativeLayout.Kind.CLOCK){TextClock clock=new TextClock(activity);clock.setTextColor(Color.WHITE);clock.setTextSize(20);clock.setGravity(Gravity.CENTER);box.addView(clock);}
            else {
                TextView val=label("—",c.kind==DriveNativeLayout.Kind.SPEED||c.kind==DriveNativeLayout.Kind.OBD?22:14);val.setMaxLines(2);box.addView(val);values.put(c.kind,val);
                if(c.kind==DriveNativeLayout.Kind.MAP&&!editing&&!layoutOnly){
                    box.setGravity(Gravity.TOP|Gravity.CENTER_HORIZONTAL);
                    mapHost=new FrameLayout(activity);box.addView(mapHost,new LinearLayout.LayoutParams(-1,0,1));
                    LinearLayout controls=new LinearLayout(activity);
                    navSearch=button(t("الوجهة","Destination"),()->navAction("nav-search"));
                    navStart=button(t("ابدأ","Start"),()->navAction("nav-start"));
                    navStop=button(t("إيقاف","Stop"),()->navAction("nav-stop"));
                    for(Button b:new Button[]{navSearch,navStart,navStop}){
                        b.setTextSize(12);b.setMinWidth(0);b.setMinimumWidth(0);
                        controls.addView(b,new LinearLayout.LayoutParams(0,dp(44),1));
                    }
                    box.addView(controls,new LinearLayout.LayoutParams(-1,-2));
                }
                if(c.kind==DriveNativeLayout.Kind.MEDIA&&!editing&&!layoutOnly){
                    LinearLayout controls=new LinearLayout(activity);
                    previous=button("⏮",()->mediaAction("previous"));play=button("▶",()->mediaAction(playing?"pause":"play"));next=button("⏭",()->mediaAction("next"));
                    for(Button b:new Button[]{previous,play,next}){b.setMinWidth(0);b.setMinimumWidth(0);controls.addView(b,new LinearLayout.LayoutParams(0,dp(44),1));}
                    previous.setContentDescription(t("السابق","Previous"));next.setContentDescription(t("التالي","Next"));box.addView(controls,new LinearLayout.LayoutParams(-1,-2));
                }
                if(!editing&&!layoutOnly&&(c.kind==DriveNativeLayout.Kind.TRIP||c.kind==DriveNativeLayout.Kind.OBD)){
                    Button manage=button(c.kind==DriveNativeLayout.Kind.TRIP?t("إدارة الرحلة","Manage trip"):t("التشخيص","Diagnostics"),()->manageAction(c.kind));
                    manage.setTextSize(12);box.addView(manage,new LinearLayout.LayoutParams(-1,dp(44)));
                    if(c.kind==DriveNativeLayout.Kind.TRIP)tripManage=manage;else obdManage=manage;
                }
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
        if(mapHost!=null)events.mapHost(mapHost);
        edit.setText(editing?t("إلغاء","Cancel"):t("تعديل","Edit"));refresh();grid.requestLayout();
    }
    void accept(JSONObject data){
        if(layoutOnly)return; // never consume live or synthetic telemetry in the QA editor
        heartbeat=System.currentTimeMillis();guard=data.optBoolean("guard",false);
        JSONObject s=data.optJSONObject("speed"),o=data.optJSONObject("rpm"),m=data.optJSONObject("media"),tr=data.optJSONObject("trip");
        speed=s==null?Double.NaN:s.optDouble("value",Double.NaN);speedAt=s==null?0:s.optLong("at",0);speedSource=s==null?"":s.optString("source","");
        rpm=o==null?Double.NaN:o.optDouble("value",Double.NaN);rpmAt=o==null?0:o.optLong("at",0);
        mediaId=m==null?"":limited(m.optString("id",""),80);mediaTitle=m==null?"":limited(m.optString("title",""),120);mediaAt=m==null?0:m.optLong("at",0);
        mediaArtist=m==null?"":limited(m.optString("artist"),80);
        playing=m!=null&&m.optBoolean("playing");canPlay=m!=null&&m.optBoolean("canPlay");canPause=m!=null&&m.optBoolean("canPause");canNext=m!=null&&m.optBoolean("canNext");canPrevious=m!=null&&m.optBoolean("canPrevious");
        canManage=data.optBoolean("canManage",false);
        tripPhase=tr==null?"":limited(tr.optString("phase",""),16);distance=tr==null?Double.NaN:tr.optDouble("distanceM",Double.NaN);duration=tr==null?Double.NaN:tr.optDouble("durationMs",Double.NaN);tripAt=tr==null?0:tr.optLong("at",0);
        JSONObject n=data.optJSONObject("navigation");
        navAt=n==null?0:n.optLong("at",0);
        navReady=n!=null&&n.optBoolean("mapReady");navCanSearch=n!=null&&n.optBoolean("canSearch");
        navCanStart=n!=null&&n.optBoolean("canStart");navCanStop=n!=null&&n.optBoolean("canStop");
        navPhase=n==null?"":limited(n.optString("phase"),16);
        navInstruction=n==null?"":limited(n.optString("instruction"),500);
        navDistance=n==null?"":limited(n.optString("distanceLabel"),80);
        navDestination=n==null?"":limited(n.optString("destination"),160);
        navTrip=n==null?"":limited(n.optString("tripLabel"),120);
        navRevision=n==null?"":limited(n.optString("revision"),32);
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
        boolean navigation=current&&DriveNativeLiveState.fresh(now,navAt,2500);
        String guidance=navigation?joinGuidance(navDistance,navInstruction,navTrip):"";
        if(guidance.isEmpty())guidance=navigation&&navReady?t("اختر الوجهة","Choose destination"):t("افتح إعداد الملاحة","Open navigation setup");
        if(navigation&&!navDestination.isEmpty()&&!"idle".equals(navPhase)&&!"guidance".equals(navPhase))guidance=navDestination+" · "+guidance;
        put(DriveNativeLayout.Kind.MAP,guidance);
        if(navSearch!=null)navSearch.setEnabled(navigation&&navCanSearch&&!editing);
        if(navStart!=null){navStart.setVisibility(navigation&&navCanStart?View.VISIBLE:View.GONE);navStart.setEnabled(navigation&&navCanStart&&!editing);}
        if(navStop!=null){navStop.setVisibility(navigation&&navCanStop?View.VISIBLE:View.GONE);navStop.setEnabled(navigation&&navCanStop&&!editing);}
        boolean media=current&&DriveNativeLiveState.fresh(now,mediaAt,6000)&&!mediaId.isEmpty();
        put(DriveNativeLayout.Kind.MEDIA,media?(mediaTitle.isEmpty()?t("مشغّل متصل","Connected player"):joinGuidance(mediaTitle,mediaArtist)):t("لا توجد جلسة حديثة","No recent session"));
        if(play!=null){play.setText(media&&playing?"Ⅱ":"▶");play.setEnabled(media&&(playing?canPause:canPlay));play.setContentDescription(playing?t("إيقاف مؤقت","Pause"):t("تشغيل","Play"));}
        if(next!=null)next.setEnabled(media&&canNext);
        if(previous!=null)previous.setEnabled(media&&canPrevious&&current&&canManage);
        boolean trip=current&&DriveNativeLiveState.fresh(now,tripAt,6000);
        String phase="running".equals(tripPhase)?t("جاري التسجيل","Recording"):"paused".equals(tripPhase)?t("متوقفة مؤقتًا","Paused"):"finished".equals(tripPhase)?t("انتهت الرحلة","Trip finished"):t("لا توجد رحلة","No trip");
        boolean activeTrip="running".equals(tripPhase)||"paused".equals(tripPhase)||"finished".equals(tripPhase);
        put(DriveNativeLayout.Kind.TRIP,trip?(activeTrip&&DriveNativeLiveState.number(distance,1e9)&&DriveNativeLiveState.number(duration,1e12)?joinGuidance(phase,String.format(Locale.ROOT,"%.1f km · %d min",distance/1000,(long)(duration/60000))):phase):"—");
        if(tripManage!=null)tripManage.setEnabled(current&&canManage);
        if(obdManage!=null)obdManage.setEnabled(current&&canManage);
    }
    private String joinGuidance(String... parts){
        StringBuilder out=new StringBuilder();
        for(String part:parts)if(!part.isEmpty()){if(out.length()>0)out.append(" · ");out.append(part);}
        return out.toString();
    }
    private void put(DriveNativeLayout.Kind k,String value){TextView v=values.get(k);if(v!=null&&!value.contentEquals(v.getText()))v.setText(value);}
    private void navAction(String action){
        long now=System.currentTimeMillis();
        if(layoutOnly||editing||!DriveNativeLiveState.fresh(now,heartbeat,2500)||!DriveNativeLiveState.fresh(now,navAt,2500))return;
        if("nav-search".equals(action)&&navCanSearch||"nav-start".equals(action)&&navCanStart||"nav-stop".equals(action)&&navCanStop)
            events.action(action,navRevision);
    }
    private void manageAction(DriveNativeLayout.Kind kind){
        if(layoutOnly||editing||!canManage||!DriveNativeLiveState.fresh(System.currentTimeMillis(),heartbeat,2500))return;
        if(kind==DriveNativeLayout.Kind.TRIP)events.action("trip-manage","");
        else if(kind==DriveNativeLayout.Kind.OBD)events.action("obd-manage","");
    }
    private void mediaAction(String a){long now=System.currentTimeMillis();if(!layoutOnly&&!editing&&DriveNativeLiveState.fresh(now,heartbeat,2500)&&DriveNativeLiveState.fresh(now,mediaAt,6000)&&!mediaId.isEmpty()&&("next".equals(a)&&canNext||"play".equals(a)&&!playing&&canPlay||"pause".equals(a)&&playing&&canPause||"previous".equals(a)&&canPrevious&&canManage))events.action(a,mediaId);}
    private final class Grid extends ViewGroup{
        Grid(){super(DriveNativeDashboard.this.activity);}
        private int edge(int i,int n){return (int)((long)i*n/12);}
        @Override protected void onMeasure(int ws,int hs){int w=MeasureSpec.getSize(ws),h=MeasureSpec.getSize(hs);setMeasuredDimension(w,h);int g=Math.min(dp(3),Math.min(w,h)/48);for(int i=0;i<getChildCount();i++){DriveNativeLayout.Card c=layout.cards().get(i);getChildAt(i).measure(MeasureSpec.makeMeasureSpec(Math.max(0,edge(c.x+c.w,w)-edge(c.x,w)-2*g),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(Math.max(0,edge(c.y+c.h,h)-edge(c.y,h)-2*g),MeasureSpec.EXACTLY));}}
        @Override protected void onLayout(boolean changed,int l,int t,int r,int b){int w=r-l,h=b-t,g=Math.min(dp(3),Math.min(w,h)/48);for(int i=0;i<getChildCount();i++){DriveNativeLayout.Card c=layout.cards().get(i);View v=getChildAt(i);int x=edge(c.x,w)+g,y=edge(c.y,h)+g;v.layout(x,y,x+v.getMeasuredWidth(),y+v.getMeasuredHeight());}}
    }
}
