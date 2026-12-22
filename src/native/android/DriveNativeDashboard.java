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
    private LinearLayout root,tools,top,designActions;private Grid grid;
    private TextView status,title; private Button edit,play,next,previous,tripManage,obdManage,themes,studio;
    private DriveNativeThemeCatalog.Spec theme;
    private DriveNativeDesign design,savedDesign;
    private DriveNativeDesign.Resolved colors;
    private DriveNativeArt art;
    private DriveNativeArt.Gauge speedGauge;
    private DriveNativeArt.Clock clockView;
    private final EnumMap<DriveNativeLayout.Kind,DriveNativeArt.Gauge> instruments=new EnumMap<>(DriveNativeLayout.Kind.class);
    private final EnumMap<DriveNativeLayout.Kind,Button> optionalControls=new EnumMap<>(DriveNativeLayout.Kind.class);
    private JSONObject technical,auxiliary;
    private String initialTheme="",savedThemeId="";
    private boolean previewing;
    private final ArrayDeque<DriveNativeDesign> undoDesign=new ArrayDeque<>();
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
        art=new DriveNativeArt(a);
        setOnDismissListener(d->{timer.removeCallbacks(tick);if(chooser!=null)chooser.dismiss();events.mapHost(null);events.closed();});
        setCanceledOnTouchOutside(false);
    }
    private String t(String a,String b){return ar?a:b;}
    private int dp(float n){return Math.round(n*activity.getResources().getDisplayMetrics().density);}
    void initialTheme(String id){if(DriveNativeThemeCatalog.contains(id))initialTheme=id;}
    private String key(){return DriveNativeDesign.layoutKey(theme.id,landscape);}
    private String designKey(){return DriveNativeDesign.styleKey(theme.id,landscape);}
    private boolean systemDark(){return (activity.getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;}
    private void load(){
        String id=prefs.getString(DriveNativeDesign.SELECTED,initialTheme);theme=DriveNativeThemeCatalog.get(id);
        savedThemeId=theme.id;previewing=false;
        loadTheme(theme.id);savedDesign=design;saved=layout;editing=false;
    }
    private void loadTheme(String id){
        theme=DriveNativeThemeCatalog.get(id);layout=DriveNativeLayout.decode(prefs.getString(key(),null),theme.layout(landscape));
        design=DriveNativeDesign.decode(prefs.getString(designKey(),null));colors=new DriveNativeDesign.Resolved(theme,design,systemDark());
        selected=null;undo.clear();undoDesign.clear();
    }
    private void previewTheme(String id){
        if(!allowed()||editing)return;
        if(!previewing){savedThemeId=theme.id;saved=layout;savedDesign=design;}
        previewing=true;loadTheme(id);render();
    }
    private void previewDesign(DriveNativeDesign next){
        if(!allowed()||editing)return;
        if(!previewing){savedThemeId=theme.id;saved=layout;savedDesign=design;}
        previewing=true;design=next;render();
    }
    private void cancelPreview(){
        if(!previewing)return;
        theme=DriveNativeThemeCatalog.get(savedThemeId);layout=saved;design=savedDesign;previewing=false;selected=null;
        if(chooser!=null)chooser.dismiss();render();
    }
    private void applyPreview(){
        if(!previewing||!allowed())return;
        if(prefs.edit().putString(DriveNativeDesign.SELECTED,theme.id).putString(designKey(),design.encode()).commit()){
            savedThemeId=theme.id;savedDesign=design;saved=layout;previewing=false;render();
        }else Toast.makeText(activity,t("تعذر الحفظ","Could not save"),Toast.LENGTH_SHORT).show();
    }
    void showDashboard(){
        landscape=activity.getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;load();
        root=new LinearLayout(activity);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(0xff081320);
        root.setLayoutDirection(ar?View.LAYOUT_DIRECTION_RTL:View.LAYOUT_DIRECTION_LTR);
        top=new LinearLayout(activity);top.setGravity(Gravity.CENTER_VERTICAL);
        title=label("",19);title.setMaxLines(1);title.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
        title.setPadding(dp(8),dp(5),dp(8),dp(5));root.addView(title,new LinearLayout.LayoutParams(-1,dp(36)));
        themes=button(t("الثيمات","Themes"),this::showThemes);studio=button(t("التصميم","Design"),this::showStudio);
        edit=button(t("تعديل","Edit"),()->{if(editing){cancelEdit();return;}if(allowed()&&!previewing){editing=true;selected=null;undo.clear();undoDesign.clear();render();}});
        Button back=button(t("رجوع","Back"),this::dismiss);
        for(Button b:new Button[]{themes,studio,edit,back}){
            b.setTextSize(12);b.setMaxLines(1);LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(42),1);lp.setMargins(dp(2),0,dp(2),0);top.addView(b,lp);
        }
        root.addView(top);
        designActions=new LinearLayout(activity);
        addDesignButton(t("تطبيق المعاينة","Apply preview"),this::applyPreview);
        addDesignButton(t("إلغاء المعاينة","Cancel preview"),this::cancelPreview);
        root.addView(designActions);
        status=label("",13);root.addView(status);
        tools=new LinearLayout(activity);tools.setOrientation(LinearLayout.VERTICAL);
        LinearLayout first=new LinearLayout(activity),second=new LinearLayout(activity);
        addTool(first,t("إضافة","Add"),()->library(false));addTool(first,t("استبدال","Replace"),()->library(true));
        addTool(first,t("حذف","Remove"),()->{if(selected!=null){DriveNativeLayout.Kind old=selected;selected=null;change(layout.remove(old));}});
        addTool(first,t("مظهر الكارت","Card style"),this::showCardStyle);
        addTool(second,t("تراجع","Undo"),()->{if(!undo.isEmpty()&&allowed()){layout=undo.pop();design=undoDesign.pop();selected=null;render();}});
        addTool(second,t("إعادة ضبط","Reset"),()->change(theme.layout(landscape)));
        addTool(second,t("حفظ","Save"),()->{
            if(!allowed())return;
            if(prefs.edit().putString(DriveNativeDesign.SELECTED,theme.id).putString(key(),layout.encode()).putString(designKey(),design.encode()).commit()){saved=layout;savedDesign=design;editing=false;selected=null;undo.clear();undoDesign.clear();render();}
            else Toast.makeText(activity,t("تعذر الحفظ، حاول مرة أخرى","Could not save; try again"),Toast.LENGTH_SHORT).show();
        });
        addTool(second,t("إلغاء","Cancel"),this::cancelEdit);
        String oldLayout=prefs.getString(landscape?"landscape":"portrait",null);
        if(oldLayout!=null)addTool(second,t("السابق","Old layout"),()->change(DriveNativeLayout.decode(prefs.getString(landscape?"landscape":"portrait",null),theme.layout(landscape))));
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
    private android.graphics.Typeface font(){return DriveNativeArt.typeface(colors.font);}
    private TextView label(String s,int size){TextView v=new TextView(activity);v.setText(s);v.setTextSize(size*colors.textScale);v.setTextColor(colors.ink);v.setTypeface(font());v.setGravity(Gravity.CENTER);return v;}
    private Button button(String s,Runnable action){Button b=new Button(activity);b.setText(s);b.setAllCaps(false);b.setOnClickListener(v->action.run());styleButton(b);return b;}
    private void styleButton(Button b){
        b.setTextColor(new android.content.res.ColorStateList(new int[][]{new int[]{-android.R.attr.state_enabled},new int[]{}},new int[]{colors.muted,colors.ink}));
        b.setTypeface(font());b.setMinWidth(0);b.setMinimumWidth(0);b.setMinHeight(0);b.setMinimumHeight(0);b.setPadding(dp(5),0,dp(5),0);b.setStateListAnimator(null);b.setBackground(new android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(0x33000000|(colors.accent&0x00ffffff)),
            art.panel(theme,colors,null,false,activity.getResources().getDisplayMetrics().density),null));
    }
    private void styleRootButtons(View v){
        if(v instanceof Button){styleButton((Button)v);return;}
        if(v instanceof TextView){((TextView)v).setTextColor(colors.ink);((TextView)v).setTypeface(font());}
        if(v instanceof ViewGroup){ViewGroup g=(ViewGroup)v;for(int i=0;i<g.getChildCount();i++)styleRootButtons(g.getChildAt(i));}
    }
    private void addDesignButton(String label,Runnable action){Button b=button(label,action);b.setTextSize(12);designActions.addView(b,new LinearLayout.LayoutParams(0,dp(40),1));}
    private TextView dialogTitle(String value){
        TextView title=new TextView(activity);title.setLayoutDirection(ar?View.LAYOUT_DIRECTION_RTL:View.LAYOUT_DIRECTION_LTR);title.setText(value);title.setTextColor(colors.ink);
        title.setTypeface(font(),android.graphics.Typeface.BOLD);title.setTextSize(18);
        title.setPadding(dp(18),dp(16),dp(18),dp(10));return title;
    }
    private void polishChooser(){
        if(chooser==null||chooser.getWindow()==null)return;
        GradientDrawable bg=new GradientDrawable();bg.setColor(colors.background);bg.setCornerRadius(dp(22));
        bg.setStroke(dp(1),colors.accent);chooser.getWindow().setBackgroundDrawable(bg);
        for(int which:new int[]{AlertDialog.BUTTON_POSITIVE,AlertDialog.BUTTON_NEGATIVE,AlertDialog.BUTTON_NEUTRAL}){
            Button b=chooser.getButton(which);if(b!=null){b.setAllCaps(false);b.setTextColor(colors.accent);b.setTypeface(font());b.setTextSize(12);}
        }
    }
    private void showThemes(){
        if(!allowed()||editing)return;
        LinearLayout shell=new LinearLayout(activity);shell.setOrientation(LinearLayout.VERTICAL);shell.setLayoutDirection(ar?View.LAYOUT_DIRECTION_RTL:View.LAYOUT_DIRECTION_LTR);
        LinearLayout modes=new LinearLayout(activity);shell.addView(modes,new LinearLayout.LayoutParams(-1,dp(44)));
        ScrollView scroll=new ScrollView(activity);scroll.setFillViewport(false);scroll.setVerticalScrollBarEnabled(true);shell.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        GridLayout list=new GridLayout(activity);list.setPadding(dp(10),dp(4),dp(10),dp(10));scroll.addView(list);
        java.util.function.Consumer<Boolean> populate=wide->{
            list.removeAllViews();list.setColumnCount(wide?(landscape?2:1):2);
            for(DriveNativeThemeCatalog.Spec entry:DriveNativeThemeCatalog.ALL){
                DriveNativeDesign p=DriveNativeDesign.decode(prefs.getString(DriveNativeDesign.styleKey(entry.id,wide),null));
                DriveNativeDesign.Resolved c=new DriveNativeDesign.Resolved(entry,p,systemDark());
                DriveNativeLayout board=DriveNativeLayout.decode(prefs.getString(DriveNativeDesign.layoutKey(entry.id,wide),null),entry.layout(wide));
                LinearLayout tile=new LinearLayout(activity);tile.setOrientation(LinearLayout.VERTICAL);tile.setPadding(dp(6),dp(6),dp(6),dp(6));
                tile.setBackground(art.panel(entry,c,null,entry.id.equals(theme.id),activity.getResources().getDisplayMetrics().density));
                tile.addView(new DriveNativeArt.BoardPreview(activity,art,entry,c,board,wide,ar),new LinearLayout.LayoutParams(-1,0,1));
                TextView name=label((ar?entry.ar:entry.en)+(entry.id.equals(theme.id)?"  ✓":""),14);name.setTextColor(c.ink);name.setMaxLines(1);
                tile.addView(name,new LinearLayout.LayoutParams(-1,dp(29)));
                tile.setOnClickListener(v->{if(chooser!=null)chooser.dismiss();previewTheme(entry.id);});
                GridLayout.LayoutParams lp=new GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED),GridLayout.spec(GridLayout.UNDEFINED,1,1f));lp.width=0;lp.height=dp(wide?148:204);lp.setMargins(dp(4),dp(4),dp(4),dp(4));list.addView(tile,lp);
            }
            scroll.scrollTo(0,0);
        };
        Button portrait=button(t("رأسي","Portrait"),()->populate.accept(false)),wide=button(t("أفقي","Landscape"),()->populate.accept(true));
        for(Button b:new Button[]{portrait,wide})modes.addView(b,new LinearLayout.LayoutParams(0,-1,1));
        populate.accept(landscape);
        chooser=new AlertDialog.Builder(activity).setCustomTitle(dialogTitle(t("الثيمات • معاينة التوزيع","Themes • layout preview"))).setView(shell).setNegativeButton(t("إغلاق","Close"),null).create();chooser.show();polishChooser();
        chooser.getWindow().setLayout(Math.min(activity.getResources().getDisplayMetrics().widthPixels-dp(20),dp(760)),Math.min(activity.getResources().getDisplayMetrics().heightPixels-dp(32),dp(620)));
    }
    private ArrayAdapter<String> fieldAdapter(String[] labels){
        return new ArrayAdapter<String>(activity,android.R.layout.simple_spinner_dropdown_item,labels){
            private View style(View v){if(v instanceof TextView){TextView label=(TextView)v;label.setTextColor(colors.ink);label.setTypeface(font());label.setTextSize(13);label.setSingleLine(true);label.setEllipsize(android.text.TextUtils.TruncateAt.END);label.setPadding(dp(9),dp(9),dp(9),dp(9));v.setBackgroundColor(colors.surface);}return v;}
            @Override public View getView(int i,View v,ViewGroup parent){return style(super.getView(i,v,parent));}
            @Override public View getDropDownView(int i,View v,ViewGroup parent){return style(super.getDropDownView(i,v,parent));}
        };
    }
    private Spinner field(LinearLayout parent,String title,String[] values,String selected){
        LinearLayout row=new LinearLayout(activity);row.setGravity(Gravity.CENTER_VERTICAL);row.setPadding(dp(9),dp(2),dp(5),dp(2));
        GradientDrawable bg=new GradientDrawable();bg.setColor(colors.surface);bg.setCornerRadius(dp(12));row.setBackground(bg);
        TextView label=new TextView(activity);label.setText(title);label.setTextSize(13);label.setTextColor(colors.ink);label.setTypeface(font());label.setMaxLines(2);
        Spinner spinner=new Spinner(activity);String[] labels=new String[values.length];
        for(int i=0;i<values.length;i++)labels[i]=option(values[i]);
        spinner.setAdapter(fieldAdapter(labels));spinner.setPopupBackgroundDrawable(new android.graphics.drawable.ColorDrawable(colors.surface));
        spinner.setSelection(Math.max(0,java.util.Arrays.asList(values).indexOf(selected)));
        row.addView(label,new LinearLayout.LayoutParams(0,-2,1));row.addView(spinner,new LinearLayout.LayoutParams(0,dp(43),1.15f));LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,dp(48));lp.setMargins(0,dp(3),0,dp(3));parent.addView(row,lp);
        return spinner;
    }
    private static String choice(String[] options,Spinner spinner){int index=spinner==null?0:spinner.getSelectedItemPosition();return options[Math.max(0,Math.min(index,options.length-1))];}
    private String[] viewChoices(Spinner vehicle,Spinner view,String saved){
        String[] valid=DriveNativeThemeCatalog.views(DriveNativeDesign.VEHICLES[Math.max(0,vehicle.getSelectedItemPosition())]);
        String[] labels=new String[valid.length];for(int i=0;i<valid.length;i++)labels[i]=option(valid[i]);
        view.setAdapter(fieldAdapter(labels));
        view.setSelection(Math.max(0,java.util.Arrays.asList(valid).indexOf(saved)));view.setEnabled(valid.length>1);return valid;
    }
    private String option(String s){
        switch(s){case "theme":return t("حسب الثيم","Theme default");case "automatic":return t("تلقائي","Automatic");case "light":return t("فاتح","Light");case "dark-blue":return t("داكن","Dark");case "none":return t("بدون صورة","No image");case "crisp":return t("حواف حادة","Crisp");case "round":return t("دائري","Rounded");case "normal":return t("عادي","Normal");case "compact":return t("صغير","Compact");case "large":return t("كبير","Large");case "pro-classic":return t("كلاسيكي","Classic");case "pro-digital":return t("رقمي","Digital");case "pro-minimal":return t("مبسط","Minimal");case "ring":return t("حلقي","Ring");case "dual":return t("مزدوج","Dual");case "ocean":return t("أزرق","Ocean");case "emerald":return t("زمردي","Emerald");case "titanium":return t("فضي","Titanium");case "amber":return t("ذهبي","Amber");case "red":return t("أحمر","Red");case "graphite":return t("جرافيت","Graphite");case "sand":return t("رملي","Sand");case "gradient":return t("تدرج","Gradient");case "road":return t("طريق ليلي","Night road");case "horizon":return t("الساحل","Coastal sunset");case "mountain":return t("جبال","Mountain");case "grid":return t("مدينة","City");case "ambient":return t("إضاءة نيون","Neon");case "carbon":return t("كربون","Carbon");case "solid":return t("لون ثابت","Solid");case "personal":return t("صورة شخصية","Personal photo");case "side":return t("جانبي","Side");case "three-quarter":return t("ثلاثة أرباع","Three-quarter");case "ui":return t("خط الواجهة","Interface");case "system":return t("خط النظام","System");case "serif":return t("كلاسيكي","Serif");case "mono":return t("أحادي","Mono");case "analog":return t("تناظري","Analog");case "digital":return t("رقمي","Digital");case "linear":return t("خطي","Linear");case "minimal":return t("بسيط","Minimal");case "luxury":return t("فاخر","Luxury");case "sport":return t("رياضي","Sport");case "retro":return t("ريترو","Retro");case "future":return t("مستقبلي","Future");case "vehicle":return t("المركبة","Vehicle");case "motorcycle":return t("دراجة نارية","Motorcycle");case "hud":return "HUD";case "amoled":return "AMOLED";case "numeric":return t("أرقام","Numeric");case "segment":return t("شرائح","Segments");case "bar":return t("شريط","Bar");case "sedan":return t("سيدان","Sedan");case "hatchback":return t("هاتشباك","Hatchback");case "suv":return "SUV";case "coupe":return t("كوبيه","Coupe");case "pickup":return t("بيك أب","Pickup");case "van":return t("فان","Van");case "wagon":return t("ستيشن واجن","Wagon");case "scooter":return t("سكوتر","Scooter");case "sportbike":return t("دراجة رياضية","Sportbike");case "cruiser":return t("كروزر","Cruiser");case "adventure":return t("أدفنشر","Adventure");default:return DriveNativeThemeCatalog.gaugeLabel(s,ar);}
    }
    private void showStudio(){
        if(!allowed()||editing)return;
        LinearLayout shell=new LinearLayout(activity);shell.setOrientation(LinearLayout.VERTICAL);shell.setLayoutDirection(ar?View.LAYOUT_DIRECTION_RTL:View.LAYOUT_DIRECTION_LTR);shell.setPadding(dp(10),dp(4),dp(10),dp(4));
        LinearLayout tabbar=new LinearLayout(activity);shell.addView(tabbar);
        ScrollView scroll=new ScrollView(activity);LinearLayout content=new LinearLayout(activity);content.setOrientation(LinearLayout.VERTICAL);scroll.addView(content);
        shell.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout look=new LinearLayout(activity),instrument=new LinearLayout(activity),vehiclePanel=new LinearLayout(activity);
        LinearLayout[] pages={look,instrument,vehiclePanel};
        for(LinearLayout page:pages){page.setOrientation(LinearLayout.VERTICAL);content.addView(page);}
        Spinner display=field(look,t("الإضاءة","Display"),DriveNativeDesign.DISPLAYS,design.display);
        Spinner accent=field(look,t("اللون","Accent"),DriveNativeDesign.ACCENTS,design.accent);
        boolean hasPhoto=DriveNativePhotoActivity.photoFile(activity,theme.id,landscape).isFile();
        String[] walls=hasPhoto?DriveNativeDesign.WALLS:java.util.Arrays.copyOf(DriveNativeDesign.WALLS,DriveNativeDesign.WALLS.length-1);
        Spinner wall=field(look,t("الخلفية","Background"),walls,design.wall);
        Button photo=button(t("اختيار صورة شخصية","Choose personal photo"),()->{
            if(!allowed()||editing||previewing)return;if(chooser!=null)chooser.dismiss();
            android.content.Intent intent=new android.content.Intent(activity,DriveNativePhotoActivity.class).putExtra("theme",theme.id).putExtra("wide",landscape);
            activity.startActivity(intent);
        });photo.setEnabled(!previewing);look.addView(photo,new LinearLayout.LayoutParams(-1,dp(44)));
        Spinner shape=field(look,t("شكل الكروت","Card shape"),DriveNativeDesign.SHAPES,design.shape);
        Spinner scale=field(look,t("حجم الخط","Text size"),DriveNativeDesign.SCALES,design.scale);
        Spinner font=field(look,t("الخط","Font"),DriveNativeDesign.FONTS,design.font);
        Spinner gauge=field(instrument,t("عداد السرعة","Speedometer"),DriveNativeDesign.GAUGES,design.gauge);
        Spinner rpm=field(instrument,t("عداد RPM","RPM gauge"),DriveNativeDesign.RPM_FACES,design.rpmFace);
        Spinner tech=field(instrument,t("عدادات فنية","Technical gauges"),DriveNativeDesign.TECH_FACES,design.technicalFace);
        Spinner clock=field(instrument,t("شكل الساعة","Clock face"),DriveNativeDesign.CLOCKS,design.clock);
        Spinner format=field(instrument,t("نظام الساعة","Clock format"),DriveNativeDesign.FORMATS,design.clockFormat);
        Spinner vehicle=field(vehiclePanel,t("نوع المركبة","Vehicle illustration"),DriveNativeDesign.VEHICLES,design.vehicle);
        Spinner view=field(vehiclePanel,t("زاوية العرض","View angle"),DriveNativeThemeCatalog.views(design.vehicle),design.view);
        final String[][] angleOptions={viewChoices(vehicle,view,design.view)};
        java.util.function.Supplier<DriveNativeDesign> draft=()->new DriveNativeDesign(
            choice(DriveNativeDesign.DISPLAYS,display),choice(DriveNativeDesign.ACCENTS,accent),choice(walls,wall),choice(DriveNativeDesign.GAUGES,gauge),choice(DriveNativeDesign.SHAPES,shape),choice(DriveNativeDesign.SCALES,scale),choice(DriveNativeDesign.FONTS,font),
            choice(DriveNativeDesign.CLOCKS,clock),choice(DriveNativeDesign.RPM_FACES,rpm),choice(DriveNativeDesign.TECH_FACES,tech),choice(DriveNativeDesign.VEHICLES,vehicle),choice(angleOptions[0],view),choice(DriveNativeDesign.FORMATS,format),design.tones,design.shapes);
        FrameLayout lookSample=new FrameLayout(activity),vehicleSample=new FrameLayout(activity);
        LinearLayout instrumentsSample=new LinearLayout(activity);instrumentsSample.setOrientation(LinearLayout.HORIZONTAL);
        look.addView(lookSample,0,new LinearLayout.LayoutParams(-1,dp(108)));
        instrument.addView(instrumentsSample,0,new LinearLayout.LayoutParams(-1,dp(108)));
        vehiclePanel.addView(vehicleSample,0,new LinearLayout.LayoutParams(-1,dp(108)));
        Runnable updateSamples=()->{
            DriveNativeDesign.Resolved preview=new DriveNativeDesign.Resolved(theme,draft.get(),systemDark());
            lookSample.removeAllViews();lookSample.setBackground(art.background(theme,preview));
            lookSample.addView(new DriveNativeArt.BoardPreview(activity,art,theme,preview,layout,landscape,ar),new FrameLayout.LayoutParams(-1,-1));
            instrumentsSample.removeAllViews();
            for(DriveNativeLayout.Kind k:new DriveNativeLayout.Kind[]{DriveNativeLayout.Kind.SPEED,DriveNativeLayout.Kind.RPM,DriveNativeLayout.Kind.ENGINE_TEMP,DriveNativeLayout.Kind.CLOCK}){
                View visual=art.sample(k,preview,ar);visual.setBackground(art.panel(theme,preview,k,false,activity.getResources().getDisplayMetrics().density));
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-1,1);lp.setMargins(dp(2),0,dp(2),0);instrumentsSample.addView(visual,lp);
            }
            vehicleSample.removeAllViews();vehicleSample.setBackground(art.panel(theme,preview,DriveNativeLayout.Kind.VEHICLE,false,activity.getResources().getDisplayMetrics().density));vehicleSample.addView(art.vehicle(preview),new FrameLayout.LayoutParams(-1,-1));
        };
        AdapterView.OnItemSelectedListener listener=new AdapterView.OnItemSelectedListener(){
            public void onNothingSelected(AdapterView<?> p){}
            public void onItemSelected(AdapterView<?> p,View v,int position,long id){
                if(p==vehicle){String prior=angleOptions[0][Math.max(0,Math.min(view.getSelectedItemPosition(),angleOptions[0].length-1))];angleOptions[0]=viewChoices(vehicle,view,prior);}
                updateSamples.run();
            }
        };
        for(Spinner control:new Spinner[]{display,accent,wall,shape,scale,font,gauge,rpm,tech,clock,format,vehicle,view})control.setOnItemSelectedListener(listener);
        updateSamples.run();
        String[] titles={t("المظهر","Appearance"),t("العدادات","Instruments"),t("المركبة","Vehicle")};
        Button[] tabs=new Button[pages.length];
        java.util.function.IntConsumer select=i->{for(int n=0;n<pages.length;n++){pages[n].setVisibility(n==i?View.VISIBLE:View.GONE);if(tabs[n]!=null)tabs[n].setSelected(n==i);}scroll.scrollTo(0,0);};
        for(int i=0;i<titles.length;i++){final int index=i;tabs[i]=button(titles[i],()->select.accept(index));tabs[i].setTextSize(12);tabbar.addView(tabs[i],new LinearLayout.LayoutParams(0,dp(42),1));}
        select.accept(0);
        chooser=new AlertDialog.Builder(activity).setCustomTitle(dialogTitle(t("استوديو التصميم • "+(landscape?"أفقي":"رأسي"),"Design Studio • "+(landscape?"Landscape":"Portrait"))))
            .setView(shell).setPositiveButton(t("معاينة حية","Live preview"),(d,w)->previewDesign(draft.get()))
            .setNeutralButton(t("استعادة المظهر","Reset style"),(d,w)->previewDesign(DriveNativeDesign.defaults())).setNegativeButton(t("إلغاء","Cancel"),null).create();chooser.show();polishChooser();
        if(chooser.getWindow()!=null){android.view.Window win=chooser.getWindow();win.setLayout(Math.min(activity.getResources().getDisplayMetrics().widthPixels-dp(24),dp(640)),Math.min(activity.getResources().getDisplayMetrics().heightPixels-dp(32),dp(540)));}
    }
    private void showCardStyle(){
        if(!editing||!allowed()||selected==null){Toast.makeText(activity,t("اختار الكارت أولا","Select a card first"),Toast.LENGTH_SHORT).show();return;}
        DriveNativeLayout.Kind kind=selected;LinearLayout content=new LinearLayout(activity);content.setOrientation(LinearLayout.VERTICAL);content.setPadding(dp(12),dp(8),dp(12),dp(8));
        Spinner tone=field(content,t("لون الكارت","Card accent"),DriveNativeDesign.ACCENTS,design.tones.containsKey(kind)?design.tones.get(kind):"theme");
        Spinner shape=field(content,t("حواف الكارت","Card shape"),DriveNativeDesign.SHAPES,design.shapes.containsKey(kind)?design.shapes.get(kind):"theme");
        String[] choices=kind==DriveNativeLayout.Kind.SPEED?DriveNativeDesign.GAUGES:kind==DriveNativeLayout.Kind.RPM?DriveNativeDesign.RPM_FACES:gaugeCard(kind)?DriveNativeDesign.TECH_FACES:kind==DriveNativeLayout.Kind.CLOCK?DriveNativeDesign.CLOCKS:kind==DriveNativeLayout.Kind.VEHICLE?DriveNativeDesign.VEHICLES:null;
        String chosen=kind==DriveNativeLayout.Kind.SPEED?design.gauge:kind==DriveNativeLayout.Kind.RPM?design.rpmFace:gaugeCard(kind)?design.technicalFace:kind==DriveNativeLayout.Kind.CLOCK?design.clock:design.vehicle;
        Spinner face=choices!=null?field(content,t("النوع والشكل","Face / type"),choices,chosen):null;
        Spinner extra=kind==DriveNativeLayout.Kind.CLOCK?field(content,t("نظام الساعة","Clock format"),DriveNativeDesign.FORMATS,design.clockFormat):kind==DriveNativeLayout.Kind.VEHICLE?field(content,t("الزاوية","View angle"),DriveNativeThemeCatalog.views(design.vehicle),design.view):null;
        final String[][] angleOptions={kind==DriveNativeLayout.Kind.VEHICLE?viewChoices(face,extra,design.view):new String[0]};
        java.util.function.Supplier<DriveNativeDesign> draft=()->{
            DriveNativeDesign p=design.card(kind,choice(DriveNativeDesign.ACCENTS,tone),choice(DriveNativeDesign.SHAPES,shape));
            String option=face!=null?choice(choices,face):"";
            return new DriveNativeDesign(p.display,p.accent,p.wall,kind==DriveNativeLayout.Kind.SPEED?option:p.gauge,p.shape,p.scale,p.font,
                kind==DriveNativeLayout.Kind.CLOCK?option:p.clock,kind==DriveNativeLayout.Kind.RPM?option:p.rpmFace,
                gaugeCard(kind)&&kind!=DriveNativeLayout.Kind.SPEED&&kind!=DriveNativeLayout.Kind.RPM?option:p.technicalFace,
                kind==DriveNativeLayout.Kind.VEHICLE?option:p.vehicle,kind==DriveNativeLayout.Kind.VEHICLE?choice(angleOptions[0],extra):p.view,
                kind==DriveNativeLayout.Kind.CLOCK?choice(DriveNativeDesign.FORMATS,extra):p.clockFormat,p.tones,p.shapes);
        };
        FrameLayout sample=new FrameLayout(activity);content.addView(sample,0,new LinearLayout.LayoutParams(-1,dp(105)));
        Runnable show=()->{
            DriveNativeDesign.Resolved p=new DriveNativeDesign.Resolved(theme,draft.get(),systemDark());sample.removeAllViews();
            sample.setBackground(art.panel(theme,p,kind,false,activity.getResources().getDisplayMetrics().density));
            View visual=art.sample(kind,p,ar);
            if(visual instanceof TextView)((TextView)visual).setTextColor(p.ink);sample.addView(visual,new FrameLayout.LayoutParams(-1,-1));
        };
        AdapterView.OnItemSelectedListener live=new AdapterView.OnItemSelectedListener(){
            public void onNothingSelected(AdapterView<?> p){}
            public void onItemSelected(AdapterView<?> p,View v,int position,long id){
                if(kind==DriveNativeLayout.Kind.VEHICLE&&p==face){String prior=angleOptions[0][Math.max(0,Math.min(extra.getSelectedItemPosition(),angleOptions[0].length-1))];angleOptions[0]=viewChoices(face,extra,prior);}show.run();
            }
        };
        for(Spinner s:new Spinner[]{tone,shape,face,extra})if(s!=null)s.setOnItemSelectedListener(live);
        chooser=new AlertDialog.Builder(activity).setCustomTitle(dialogTitle(name(kind))).setView(content).setPositiveButton(t("معاينة","Preview"),(d,w)->{
            if(editing&&allowed()){pushUndo();design=draft.get();render();}
        }).setNegativeButton(t("إلغاء","Cancel"),null).create();chooser.show();polishChooser();show.run();
    }
    private void addTool(LinearLayout row,String title,Runnable action){Button b=button(title,()->{if(allowed()&&editing)action.run();});b.setMinWidth(0);b.setMinimumWidth(0);b.setTextSize(12);row.addView(b,new LinearLayout.LayoutParams(0,-2,1));}
    private boolean allowed(){
        if(!isShowing()||activity.isFinishing()||activity.isDestroyed())return false;
        if(layoutOnly)return true; // explicitly confirmed, QA design-only; no live driving controls
        return DriveNativeLiveState.editable(guard,isShowing(),System.currentTimeMillis(),heartbeat,speed,speedAt,speedSource);
    }
    private void cancelEdit(){if(!editing)return;editing=false;layout=saved;design=savedDesign;selected=null;undo.clear();undoDesign.clear();if(chooser!=null)chooser.dismiss();render();}
    private void pushUndo(){if(undo.size()>=20){undo.removeLast();undoDesign.removeLast();}undo.push(layout);undoDesign.push(design);}
    private void change(DriveNativeLayout next){if(!editing||!allowed()||next==layout)return;pushUndo();layout=next;render();}
    private String name(DriveNativeLayout.Kind k){switch(k){
        case CLOCK:return t("الساعة","Clock");case SPEED:return t("السرعة","Speed");case MAP:return t("الملاحة","Navigation");
        case MEDIA:return t("الموسيقى","Music");case TRIP:return t("الرحلة","Trip");case OBD:return t("قراءات المركبة","Vehicle readings");
        case RPM:return t("دوران المحرك","RPM");case ENGINE_TEMP:return t("حرارة المحرك","Coolant");case VOLTAGE:return t("الفولت","Voltage");case FUEL:return t("مستوى الوقود","Fuel");
        case VEHICLE:return t("المركبة","Vehicle");case WEATHER:return t("الطقس","Weather");case PRAYER:return t("الصلاة القادمة","Next prayer");case MAINTENANCE:return t("الصيانة","Maintenance");default:return k.name();}}
    private boolean gaugeCard(DriveNativeLayout.Kind k){return k==DriveNativeLayout.Kind.SPEED||k==DriveNativeLayout.Kind.RPM||k==DriveNativeLayout.Kind.ENGINE_TEMP||k==DriveNativeLayout.Kind.VOLTAGE||k==DriveNativeLayout.Kind.FUEL; }
    private boolean optionalCard(DriveNativeLayout.Kind k){return k==DriveNativeLayout.Kind.VEHICLE||k==DriveNativeLayout.Kind.WEATHER||k==DriveNativeLayout.Kind.PRAYER||k==DriveNativeLayout.Kind.MAINTENANCE; }
    private void library(boolean replace){
        if(!editing||!allowed()||(replace&&selected==null))return;
        DriveNativeLayout.Kind old=selected;
        ScrollView scroll=new ScrollView(activity);GridLayout list=new GridLayout(activity);list.setColumnCount(2);
        list.setPadding(dp(8),dp(4),dp(8),dp(4));int count=0;
        for(DriveNativeLayout.Kind kind:DriveNativeLayout.Kind.values()){
            boolean present=layout.find(kind)!=null;
            if(!((replace&&kind!=old)||(!replace&&!present)))continue;
            count++;
            LinearLayout tile=new LinearLayout(activity);tile.setOrientation(LinearLayout.VERTICAL);tile.setGravity(Gravity.CENTER);tile.setPadding(dp(6),dp(4),dp(6),dp(4));
            tile.setBackground(art.panel(theme,colors,kind,false,activity.getResources().getDisplayMetrics().density));
            tile.addView(label(name(kind)+(present?t(" • تبديل"," • Swap"):""),13));
            View visual=art.sample(kind,colors,ar);tile.addView(visual,new LinearLayout.LayoutParams(-1,0,1));
            tile.setOnClickListener(v->{
                if(!editing||!allowed())return;if(chooser!=null)chooser.dismiss();
                DriveNativeLayout next=replace?(layout.find(kind)!=null?layout.swap(old,kind):layout.replace(old,kind)):layout.add(kind);
                if(next==layout)Toast.makeText(activity,t("لا توجد مساحة كافية","No free space"),Toast.LENGTH_SHORT).show();
                else{selected=kind;change(next);}
            });
            GridLayout.LayoutParams params=new GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED),GridLayout.spec(GridLayout.UNDEFINED,1,1f));params.width=0;params.height=dp(128);params.setMargins(dp(4),dp(4),dp(4),dp(4));list.addView(tile,params);
        }
        if(count==0){Toast.makeText(activity,t("كل الويدجت مضافة","All widgets are present"),Toast.LENGTH_SHORT).show();return;}
        scroll.addView(list);chooser=new AlertDialog.Builder(activity).setCustomTitle(dialogTitle(t("مكتبة الويدجت","Widget library"))).setView(scroll).setNegativeButton(t("إلغاء","Cancel"),null).create();chooser.show();polishChooser();
    }
    private void render(){
        colors=new DriveNativeDesign.Resolved(theme,design,systemDark());
        root.setBackground(art.background(theme,colors));
        if(getWindow()!=null){getWindow().setStatusBarColor(colors.background);getWindow().setNavigationBarColor(colors.background);}
        title.setText(ar?theme.ar:theme.en);
        styleRootButtons(title);styleRootButtons(top);styleRootButtons(tools);styleRootButtons(designActions);styleRootButtons(status);
        designActions.setVisibility(previewing?View.VISIBLE:View.GONE);
        tools.setVisibility(editing?View.VISIBLE:View.GONE);
        if(mapHost!=null)events.mapHost(null);
        mapHost=null;navSearch=null;navStart=null;navStop=null;
        grid.removeAllViews();values.clear();instruments.clear();optionalControls.clear();clockView=null;speedGauge=null;play=null;next=null;previous=null;tripManage=null;obdManage=null;
        for(DriveNativeLayout.Card c:layout.cards()){
            AdaptiveCard box=new AdaptiveCard();box.setOrientation(LinearLayout.VERTICAL);box.setGravity(Gravity.CENTER);
            box.setBackground(art.panel(theme,colors,c.kind,selected==c.kind&&editing,activity.getResources().getDisplayMetrics().density));
            box.setPadding(dp(6),dp(4),dp(6),dp(4));box.heading=label(name(c.kind),13);box.heading.setMaxLines(1);box.addView(box.heading);
            if(c.kind==DriveNativeLayout.Kind.CLOCK){
                clockView=new DriveNativeArt.Clock(activity,colors,colors.cardAccent(c.kind),layoutOnly);box.addView(clockView,new LinearLayout.LayoutParams(-1,0,1));
            }else {
                TextView val=label("—",c.kind==DriveNativeLayout.Kind.SPEED||c.kind==DriveNativeLayout.Kind.OBD?22:14);val.setMaxLines(2);
                if(gaugeCard(c.kind)){
                    DriveNativeArt.Gauge gauge=new DriveNativeArt.Gauge(activity,colors,colors.cardAccent(c.kind),c.kind);
                    if(c.kind==DriveNativeLayout.Kind.SPEED)speedGauge=gauge;else instruments.put(c.kind,gauge);
                    box.addView(gauge,new LinearLayout.LayoutParams(-1,0,1));
                }else if(c.kind==DriveNativeLayout.Kind.VEHICLE){
                    box.addView(art.vehicle(colors),new LinearLayout.LayoutParams(-1,0,1));box.addView(val);values.put(c.kind,val);box.primary=val;
                }else{box.addView(val);values.put(c.kind,val);box.primary=val;
                    if(c.kind==DriveNativeLayout.Kind.MAP&&layoutOnly){box.addView(new DriveNativeArt.MapSample(activity,colors),new LinearLayout.LayoutParams(-1,0,1));}
                }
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
                    box.controls=controls;box.addView(controls,new LinearLayout.LayoutParams(-1,-2));
                }
                if(c.kind==DriveNativeLayout.Kind.MEDIA&&!editing&&!layoutOnly){
                    LinearLayout controls=new LinearLayout(activity);
                    previous=button("⏮",()->mediaAction("previous"));play=button("▶",()->mediaAction(playing?"pause":"play"));next=button("⏭",()->mediaAction("next"));
                    for(Button b:new Button[]{previous,play,next}){b.setMinWidth(0);b.setMinimumWidth(0);controls.addView(b,new LinearLayout.LayoutParams(0,dp(44),1));}
                    previous.setContentDescription(t("السابق","Previous"));next.setContentDescription(t("التالي","Next"));box.controls=controls;box.addView(controls,new LinearLayout.LayoutParams(-1,-2));
                }
                if(!editing&&!layoutOnly&&(c.kind==DriveNativeLayout.Kind.TRIP||c.kind==DriveNativeLayout.Kind.OBD)){
                    Button manage=button(c.kind==DriveNativeLayout.Kind.TRIP?t("إدارة الرحلة","Manage trip"):t("التشخيص","Diagnostics"),()->manageAction(c.kind));
                    manage.setTextSize(12);box.controls=manage;box.addView(manage,new LinearLayout.LayoutParams(-1,dp(44)));
                    if(c.kind==DriveNativeLayout.Kind.TRIP)tripManage=manage;else obdManage=manage;
                }
                if(!editing&&!layoutOnly&&optionalCard(c.kind)){
                    Button manage=button(c.kind==DriveNativeLayout.Kind.VEHICLE?t("الجراج","Garage"):t("التفاصيل","Details"),()->manageAction(c.kind));
                    manage.setTextSize(12);box.controls=manage;box.addView(manage,new LinearLayout.LayoutParams(-1,dp(44)));optionalControls.put(c.kind,manage);
                }
            }
            if(editing){box.setGravity(Gravity.TOP|Gravity.CENTER_HORIZONTAL);if(!gaugeCard(c.kind)&&c.kind!=DriveNativeLayout.Kind.CLOCK&&c.kind!=DriveNativeLayout.Kind.VEHICLE&&!(layoutOnly&&c.kind==DriveNativeLayout.Kind.MAP))box.addView(new View(activity),new LinearLayout.LayoutParams(-1,0,1));TextView hint=label("↘",15);hint.setGravity(Gravity.RIGHT|Gravity.CENTER_VERTICAL);hint.setTextColor(colors.cardAccent(c.kind));box.addView(hint,new LinearLayout.LayoutParams(-1,dp(26)));box.setOnTouchListener(new View.OnTouchListener(){
                float x,y;boolean resize;
                private void clear(View v){v.setTranslationX(0);v.setTranslationY(0);v.setScaleX(1);v.setScaleY(1);v.setTranslationZ(0);grid.target=null;grid.invalidate();if(v.getParent()!=null)v.getParent().requestDisallowInterceptTouchEvent(false);}
                public boolean onTouch(View v,MotionEvent e){
                    if(!allowed())return false;
                    switch(e.getActionMasked()){
                        case MotionEvent.ACTION_DOWN:grid.target=null;x=e.getRawX();y=e.getRawY();resize=e.getX()>=v.getWidth()-Math.max(dp(34),v.getWidth()*.22f)&&e.getY()>=v.getHeight()-Math.max(dp(34),v.getHeight()*.20f);
                            v.setPivotX(0);v.setPivotY(0);v.setTranslationZ(dp(12));v.getParent().requestDisallowInterceptTouchEvent(true);return true;
                        case MotionEvent.ACTION_MOVE:{
                            float rx=e.getRawX()-x,ry=e.getRawY()-y,cw=grid.getWidth()/12f,ch=grid.getHeight()/12f;
                            if(resize){int minW=DriveNativeLayout.minWidth(c.kind),minH=DriveNativeLayout.minHeight(c.kind);rx=Math.max((Math.min(c.w,minW)-c.w)*cw,Math.min((12-c.x-c.w)*cw,rx));ry=Math.max((Math.min(c.h,minH)-c.h)*ch,Math.min((12-c.y-c.h)*ch,ry));v.setScaleX(1+rx/Math.max(1,v.getWidth()));v.setScaleY(1+ry/Math.max(1,v.getHeight()));}
                            else{rx=Math.max(-c.x*cw,Math.min((12-c.x-c.w)*cw,rx));ry=Math.max(-c.y*ch,Math.min((12-c.y-c.h)*ch,ry));v.setTranslationX(rx);v.setTranslationY(ry);}
                            int dx=Math.round(rx/Math.max(1,cw)),dy=Math.round(ry/Math.max(1,ch));
                            DriveNativeLayout.Card snap=resize?new DriveNativeLayout.Card(c.kind,c.x,c.y,Math.max(2,c.w+dx),Math.max(2,c.h+dy)):new DriveNativeLayout.Card(c.kind,c.x+dx,c.y+dy,c.w,c.h);
                            DriveNativeLayout.Card last=grid.target;
                            if(last==null||last.x!=snap.x||last.y!=snap.y||last.w!=snap.w||last.h!=snap.h){
                                grid.target=snap;grid.validTarget=(resize?layout.place(snap):layout.moveOrSwap(snap))!=layout;grid.invalidate();
                            }return true;
                        }
                        case MotionEvent.ACTION_UP:
                            DriveNativeLayout.Card proposed=grid.target;clear(v);
                            int dx=Math.round((e.getRawX()-x)*12/Math.max(1,grid.getWidth())),dy=Math.round((e.getRawY()-y)*12/Math.max(1,grid.getHeight()));
                            selected=c.kind;
                            if(dx==0&&dy==0){render();return true;}
                            DriveNativeLayout.Card target=proposed!=null?proposed:resize?new DriveNativeLayout.Card(c.kind,c.x,c.y,Math.max(2,c.w+dx),Math.max(2,c.h+dy)):new DriveNativeLayout.Card(c.kind,c.x+dx,c.y+dy,c.w,c.h);
                            DriveNativeLayout n=resize?layout.place(target):layout.moveOrSwap(target);
                            if(n==layout){Toast.makeText(activity,t("المكان غير متاح","Position unavailable"),Toast.LENGTH_SHORT).show();render();}else change(n);return true;
                        case MotionEvent.ACTION_CANCEL:clear(v);return true;
                        default:return true;
                    }
                }
            });}
            if(!editing&&c.kind!=DriveNativeLayout.Kind.MAP)box.setOnLongClickListener(v->{
                if(!allowed()||previewing)return false;editing=true;selected=c.kind;undo.clear();undoDesign.clear();render();return true;
            });
            grid.addView(box,new ViewGroup.LayoutParams(-1,-1));
        }
        if(mapHost!=null)events.mapHost(mapHost);
        if(!layoutOnly){
            events.action("theme-map",theme.id+":"+(colors.dark?"dark":"light"));
            StringBuilder names=new StringBuilder();for(DriveNativeLayout.Card c:layout.cards()){if(names.length()>0)names.append(',');names.append(c.kind.name());}
            events.action("visible-cards",names.toString());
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
        mediaArtist=m==null?"":limited(m.optString("artist"),80);
        playing=m!=null&&m.optBoolean("playing");canPlay=m!=null&&m.optBoolean("canPlay");canPause=m!=null&&m.optBoolean("canPause");canNext=m!=null&&m.optBoolean("canNext");canPrevious=m!=null&&m.optBoolean("canPrevious");
        canManage=data.optBoolean("canManage",false);
        tripPhase=tr==null?"":limited(tr.optString("phase",""),16);distance=tr==null?Double.NaN:tr.optDouble("distanceM",Double.NaN);duration=tr==null?Double.NaN:tr.optDouble("durationMs",Double.NaN);tripAt=tr==null?0:tr.optLong("at",0);
        technical=data.optJSONObject("technical");auxiliary=data.optJSONObject("auxiliary");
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
        if(root==null)return;if(clockView!=null)clockView.update();long now=System.currentTimeMillis();boolean current=DriveNativeLiveState.fresh(now,heartbeat,2500);
        if(editing&&!allowed()){cancelEdit();return;}
        if(previewing&&!allowed()){cancelPreview();return;}
        if(!allowed()&&chooser!=null&&chooser.isShowing())chooser.dismiss();
        edit.setEnabled(allowed()&&!previewing);themes.setEnabled(allowed()&&!editing);studio.setEnabled(allowed()&&!editing);
        if(layoutOnly){
            status.setText(previewing?t("معاينة حية • لم تُحفظ","Live preview • not saved"):editing?t("اسحب الكارت أو الحافة ↘ ثم احفظ • اختبار فقط","Drag card or corner ↘, then save • QA only")
                :t("معاينة تصميم • قيم توضيحية وليست بيانات حية","Design preview • sample values, not live"));
            for(DriveNativeLayout.Kind kind:DriveNativeLayout.Kind.values())put(kind,DriveNativeArt.previewText(kind,ar));
            if(speedGauge!=null)speedGauge.data(82,2400,t("مثال","Sample"));
            for(java.util.Map.Entry<DriveNativeLayout.Kind,DriveNativeArt.Gauge> e:instruments.entrySet())
                e.getValue().data(DriveNativeArt.sampleValue(e.getKey()),Double.NaN,t("مثال","Sample"));
            return;
        }
        status.setText(previewing?t("معاينة حية • التغييرات لم تُحفظ","Live preview • not saved"):editing?t("اسحب الكارت أو الحافة ↘ ثم احفظ","Drag card or corner ↘, then save"):allowed()?t("متوقف • التعديل متاح","Parked • editing available"):t("التعديل مقفل حتى قراءة توقف حديثة","Editing locked until a fresh parked reading"));
        boolean speedFresh=current&&DriveNativeLiveState.fresh(now,speedAt,"obd".equals(speedSource)?3500:5000)&&DriveNativeLiveState.number(speed,360);
        boolean rpmFresh=current&&DriveNativeLiveState.fresh(now,rpmAt,5000)&&DriveNativeLiveState.number(rpm,20000);
        if(speedGauge!=null)speedGauge.data(speedFresh?speed:Double.NaN,rpmFresh?rpm:Double.NaN,speedFresh?speedSource:"");
        for(java.util.Map.Entry<DriveNativeLayout.Kind,DriveNativeArt.Gauge> e:instruments.entrySet()){
            double value=e.getKey()==DriveNativeLayout.Kind.RPM?(rpmFresh?rpm:Double.NaN):metric(e.getKey(),now,current);
            e.getValue().data(value,Double.NaN,Double.isFinite(value)?"OBD":"");
        }
        double temp=metric(DriveNativeLayout.Kind.ENGINE_TEMP,now,current),voltage=metric(DriveNativeLayout.Kind.VOLTAGE,now,current),fuel=metric(DriveNativeLayout.Kind.FUEL,now,current);
        String obd=joinGuidance(rpmFresh?Math.round(rpm)+" RPM":"",Double.isFinite(temp)?Math.round(temp)+" °C":"",Double.isFinite(voltage)?String.format(Locale.ROOT,"%.1f V",voltage):"",Double.isFinite(fuel)?Math.round(fuel)+"%":"");
        put(DriveNativeLayout.Kind.OBD,obd.isEmpty()?"—":obd);
        for(DriveNativeLayout.Kind k:optionalControls.keySet())optionalControls.get(k).setEnabled(current&&canManage);
        optional(DriveNativeLayout.Kind.WEATHER,"weather",now,current);
        optional(DriveNativeLayout.Kind.PRAYER,"prayer",now,current);
        optional(DriveNativeLayout.Kind.VEHICLE,"vehicle",now,current);
        optional(DriveNativeLayout.Kind.MAINTENANCE,"maintenance",now,current);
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
    private double metric(DriveNativeLayout.Kind kind,long now,boolean current){
        if(!current||technical==null)return Double.NaN;JSONObject row=technical.optJSONObject(kind.name());
        if(row==null||!DriveNativeLiveState.fresh(now,row.optLong("at",0),5000))return Double.NaN;
        double n=row.optDouble("value",Double.NaN);return Double.isFinite(n)?n:Double.NaN;
    }
    private void optional(DriveNativeLayout.Kind kind,String id,long now,boolean current){
        JSONObject info=auxiliary==null?null:auxiliary.optJSONObject(id);
        if(!current||info==null||!DriveNativeLiveState.fresh(now,info.optLong("at",0),id.equals("weather")?180000:id.equals("prayer")?120000:120000)){
            put(kind,t("غير متاح","Unavailable"));return;
        }
        String main=limited(info.optString("main"),140),sub=limited(info.optString("sub"),140);
        put(kind,main.isEmpty()?t("غير متاح","Unavailable"):joinGuidance(main,sub));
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
        else if(optionalCard(kind))events.action("optional-manage",kind.name());
    }
    private void mediaAction(String a){long now=System.currentTimeMillis();if(!layoutOnly&&!editing&&DriveNativeLiveState.fresh(now,heartbeat,2500)&&DriveNativeLiveState.fresh(now,mediaAt,6000)&&!mediaId.isEmpty()&&("next".equals(a)&&canNext||"play".equals(a)&&!playing&&canPlay||"pause".equals(a)&&playing&&canPause||"previous".equals(a)&&canPrevious&&canManage))events.action(a,mediaId);}
    private final class AdaptiveCard extends LinearLayout{
        TextView heading,primary;View controls;
        AdaptiveCard(){super(DriveNativeDashboard.this.activity);setClipChildren(true);}
        @Override protected void onMeasure(int ws,int hs){
            int w=MeasureSpec.getSize(ws),h=MeasureSpec.getSize(hs);
            boolean compact=h<dp(104),tiny=h<dp(68);
            if(heading!=null){heading.setVisibility(compact&&controls!=null&&!editing?View.GONE:View.VISIBLE);heading.setTextSize((w<dp(100)?11:13)*colors.textScale);}
            if(primary!=null){primary.setMaxLines(compact?1:3);primary.setEllipsize(android.text.TextUtils.TruncateAt.END);primary.setTextSize((w<dp(100)?12:compact?13:17)*colors.textScale);}
            if(controls!=null&&tiny&&!editing){controls.setMinimumHeight(dp(40));}
            super.onMeasure(ws,hs);
        }
    }
    private final class Grid extends ViewGroup{
        DriveNativeLayout.Card target;boolean validTarget;
        final android.graphics.Paint guide=new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        Grid(){super(DriveNativeDashboard.this.activity);setClipChildren(false);}
        @Override protected void dispatchDraw(android.graphics.Canvas canvas){
            super.dispatchDraw(canvas);
            if(!editing||target==null)return;
            guide.setStyle(android.graphics.Paint.Style.STROKE);guide.setStrokeWidth(dp(2));guide.setColor(validTarget?colors.accent:0xffe65e56);
            canvas.drawRect(edge(target.x,getWidth()),edge(target.y,getHeight()),edge(target.x+target.w,getWidth()),edge(target.y+target.h,getHeight()),guide);
        }
        private int edge(int i,int n){return (int)((long)i*n/12);}
        @Override protected void onMeasure(int ws,int hs){int w=MeasureSpec.getSize(ws),h=MeasureSpec.getSize(hs);setMeasuredDimension(w,h);int g=Math.min(dp(3),Math.min(w,h)/48);for(int i=0;i<getChildCount();i++){DriveNativeLayout.Card c=layout.cards().get(i);getChildAt(i).measure(MeasureSpec.makeMeasureSpec(Math.max(0,edge(c.x+c.w,w)-edge(c.x,w)-2*g),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(Math.max(0,edge(c.y+c.h,h)-edge(c.y,h)-2*g),MeasureSpec.EXACTLY));}}
        @Override protected void onLayout(boolean changed,int l,int t,int r,int b){int w=r-l,h=b-t,g=Math.min(dp(3),Math.min(w,h)/48);for(int i=0;i<getChildCount();i++){DriveNativeLayout.Card c=layout.cards().get(i);View v=getChildAt(i);int x=edge(c.x,w)+g,y=edge(c.y,h)+g;v.layout(x,y,x+v.getMeasuredWidth(),y+v.getMeasuredHeight());}}
    }
}
