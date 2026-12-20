package ch.deletescape.lawnchair.widget.car;

import android.app.*;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.content.pm.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.provider.Settings;
import android.view.*;
import android.widget.*;
import java.util.*;
import java.text.DateFormat;
import ch.deletescape.lawnchair.Launcher;
import ch.deletescape.lawnchair.R;
import ch.deletescape.lawnchair.widget.car.CarWidgetRegistry.Kind;

/** Artwork and responsive native drawing for each separately editable workspace widget. */
final class CarWidgetSurface extends View {
    private static final int WHITE=0xffecf6ff, MUTED=0xff9baec3, CYAN=0xff50d3ff, BLUE=0xff38a5ff;
    private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
    private final Map<Integer,Drawable> icons=new HashMap<>();
    private static Bitmap car;
    private final Launcher launcher;
    private final Kind kind;
    private final int id;
    private final CarData data;
    private final CarMapTiles map;
    private final ArrayList<Target> targets=new ArrayList<>();
    private float W,H,scale,downX,downY,lastX,lastY;
    private boolean moved;
    private RectF mapArea;
    private static final class Target { final RectF rect;final Runnable action;Target(RectF r,Runnable a){rect=r;action=a;} }
    CarWidgetSurface(Context c,int id,Kind kind){
        super(c);launcher=Launcher.getLauncher(c);this.id=id;this.kind=kind;data=CarData.get(c);
        map=kind==Kind.MAP?new CarMapTiles(c,this::postInvalidate):null;
        setClickable(true);setFocusable(true);setContentDescription(c.getString(kind.label));
        if(kind==Kind.SPEED&&car==null)car=BitmapFactory.decodeResource(getResources(),R.drawable.car_front);
    }
    private String s(int r){return getResources().getString(r);}
    private boolean landscape(){return getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;}
    @Override protected void onDraw(Canvas canvas){
        super.onDraw(canvas);if(getWidth()<4||getHeight()<4)return;
        scale=Math.min(getWidth(),getHeight())/100f;W=getWidth()/scale;H=getHeight()/scale;
        targets.clear();canvas.save();canvas.scale(scale,scale);
        int top=0xff071422,bottom=0xff0e263c;
        if(kind==Kind.HEADER){
            HeaderPreferences.Style style=HeaderPreferences.read(getContext(),id,landscape());
            if(style.background==1){top=0xff161b23;bottom=0xff242b33;}
            else if(style.background==2){top=0x44102030;bottom=0x33102030;}
        }
        panel(canvas,1,1,W-1,H-1,Math.min(11,Math.min(W,H)*.12f),top,bottom,true);
        switch(kind){
            case HEADER:header(canvas);break;
            case SPEED:speed(canvas);break;
            case MAP:map(canvas);break;
            case MEDIA:media(canvas);break;
            case WEATHER:weather(canvas);break;
            case NAVIGATION:nav(canvas);break;
            default:shortcut(canvas);break;
        }
        canvas.restore();
    }
    private void panel(Canvas c,float l,float t,float r,float b,float radius,int a,int z,boolean edge){
        if(r<=l||b<=t)return;
        RectF box=new RectF(l,t,r,b);p.setStyle(Paint.Style.FILL);
        p.setShader(new LinearGradient(l,t,r,b,a,z,Shader.TileMode.CLAMP));c.drawRoundRect(box,radius,radius,p);p.setShader(null);
        if(edge){p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2.5f);p.setColor(0x2525bafa);c.drawRoundRect(box,radius,radius,p);
            p.setStrokeWidth(.70f);p.setColor(0xff34769e);c.drawRoundRect(box,radius,radius,p);p.setStyle(Paint.Style.FILL);}
    }
    private void text(Canvas c,String value,float x,float baseline,float size,int color,boolean bold,Paint.Align align,float limit){
        if(value==null||limit<=0)return;p.setTypeface(Typeface.create("sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));p.setTextSize(Math.max(2,size));p.setTextAlign(align);p.setColor(color);
        String display=value;if(p.measureText(display)>limit){display=android.text.TextUtils.ellipsize(display,new android.text.TextPaint(p),limit,android.text.TextUtils.TruncateAt.END).toString();}
        c.drawText(display,x,baseline,p);
    }
    private void center(Canvas c,String value,float x,float baseline,float size,int color,boolean bold,float limit){text(c,value,x,baseline,size,color,bold,Paint.Align.CENTER,limit);}
    private void label(Canvas c,String value,float x,float y,float size,float width){text(c,value,x,y,size,MUTED,false,Paint.Align.LEFT,width);}
    private void icon(Canvas c,int res,float x,float y,float size,int color){
        Drawable d=icons.get(res);if(d==null){d=getResources().getDrawable(res,getContext().getTheme()).mutate();icons.put(res,d);}
        d.setTint(color);d.setBounds(Math.round(x-size/2),Math.round(y-size/2),Math.round(x+size/2),Math.round(y+size/2));d.draw(c);
    }
    private void circle(Canvas c,float x,float y,float radius,int color){p.setColor(color);c.drawCircle(x,y,radius,p);}
    private void target(float x,float y,float w,float h,Runnable action){targets.add(new Target(new RectF(x,y,x+w,y+h),action));}
    private void actionIcon(Canvas c,int res,float x,float y,float size,int color,Runnable action){
        icon(c,res,x,y,size,color);float hit=Math.max(size*1.8f,24);target(x-hit/2,y-hit/2,hit,hit,action);
    }
    private void header(Canvas c){
        HeaderPreferences.Style st=HeaderPreferences.read(getContext(),id,landscape());
        HeaderStatus status=HeaderStatus.read(getContext());int accent=st.accent==1?WHITE:st.accent==2?0xffffc46d:st.accent==3?0xff8aafff:CYAN;
        float brand=Math.min(W*.35f,235),right=Math.max(80,W*.19f),logo=H*.53f;
        float x=H*.43f;
        if(st.shows(HeaderPreferences.LOGO)){
            circle(c,x,H*.5f,logo*.60f,0xff16395a);circle(c,x,H*.5f,logo*.51f,0xff0a1a2c);icon(c,R.drawable.car_icon_car,x,H*.5f,logo*.75f,accent);x+=logo*.73f;
        }else x=6;
        text(c,"AutoSmart",x,H*.48f,Math.min(H*.30f,(brand-x)/5.5f),WHITE,true,Paint.Align.LEFT,brand-x);
        label(c,"Car Edition",x,H*.71f,H*.17f,brand-x);
        target(0,0,brand,H,this::configureHeader);
        float gear=st.shows(HeaderPreferences.SETTINGS)?H*.65f:0;
        float clockRight=W-gear-6;
        if(st.shows(HeaderPreferences.CLOCK))text(c,DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()),clockRight,H*.46f,H*.28f,WHITE,true,Paint.Align.RIGHT,right);
        if(st.shows(HeaderPreferences.DATE))text(c,android.text.format.DateFormat.format("EEE, d MMM",new Date()).toString(),clockRight,H*.70f,H*.16f,MUTED,false,Paint.Align.RIGHT,right);
        if(gear>0)actionIcon(c,R.drawable.ic_setting,W-gear*.48f,H*.5f,H*.33f,WHITE,()->headerAction(HeaderActionActivity.LAUNCHER_SETTINGS));
        ArrayList<Integer> list=new ArrayList<>();if(st.shows(HeaderPreferences.NETWORK))list.add(0);if(st.shows(HeaderPreferences.BLUETOOTH))list.add(1);if(st.shows(HeaderPreferences.GPS))list.add(2);list.add(3);
        float start=brand+4,end=clockRight-(st.shows(HeaderPreferences.CLOCK)||st.shows(HeaderPreferences.DATE)?right:0)-4;
        if(end>start+8){
            panel(c,start,H*.14f,end,H*.86f,H*.24f,0xff101f30,0xff132c45,false);
            float gap=(end-start)/list.size();
            for(int i=0;i<list.size();i++){float cx=start+gap*(i+.5f),size=Math.min(H*.34f,gap*.65f);
                switch(list.get(i)){
                    case 0:actionIcon(c,status.network==HeaderStatus.MOBILE?R.drawable.autosmart_header_mobile:R.drawable.autosmart_header_wifi,cx,H*.5f,size,status.network>0?accent:MUTED,()->headerAction(status.network==HeaderStatus.MOBILE?HeaderActionActivity.MOBILE:HeaderActionActivity.NETWORK));break;
                    case 1:actionIcon(c,R.drawable.autosmart_header_bluetooth,cx,H*.5f,size,status.bluetooth==1?accent:MUTED,()->headerAction(HeaderActionActivity.BLUETOOTH));break;
                    case 2:actionIcon(c,R.drawable.autosmart_header_gps,cx,H*.5f,size,status.gps==1?accent:MUTED,()->headerAction(HeaderActionActivity.GPS));break;
                    default:actionIcon(c,R.drawable.car_icon_car,cx,H*.5f,size,accent,this::configureHeader);
                }
            }
        }
    }
    private void speed(Canvas c){
        float gaugeW=Math.min(W*.90f,H*1.05f),cx=W*.5f,cy=H*.46f,r=Math.min(gaugeW*.40f,H*.32f);
        RectF arc=new RectF(cx-r,cy-r,cx+r,cy+r);
        p.setStyle(Paint.Style.STROKE);p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeWidth(r*.10f);p.setColor(0xff1c3652);c.drawArc(arc,150,240,false,p);
        p.setShader(new SweepGradient(cx,cy,new int[]{0xff29bfff,0xff3c82ff,0xff8e50ff,0xff25ddff,0xff29bfff},null));c.drawArc(arc,150,240,false,p);p.setShader(null);
        for(int i=0;i<=22;i++){double a=Math.toRadians(150+240*i/22.0);float ca=(float)Math.cos(a),sa=(float)Math.sin(a);
            float q=r*(i%2==0?.83f:.90f);p.setColor(i%2==0?0xffd4e7fa:0xff5b81aa);p.setStrokeWidth(i%2==0?1.1f:.55f);c.drawLine(cx+ca*q,cy+sa*q,cx+ca*r*.96f,cy+sa*r*.96f,p);
            if(i%4==0){p.setStyle(Paint.Style.FILL);center(c,Integer.toString(i*10),cx+ca*r*.70f,cy+sa*r*.70f+r*.055f,r*.11f,MUTED,false,r*.32f);p.setStyle(Paint.Style.STROKE);}
        }
        p.setStyle(Paint.Style.FILL);p.setStrokeCap(Paint.Cap.BUTT);
        boolean hasSpeed=data.validLocation()&&data.location.hasSpeed();int speed=hasSpeed?Math.max(0,Math.round(data.location.getSpeed()*3.6f)):0;
        if(hasSpeed){double angle=Math.toRadians(150+240*Math.min(220,speed)/220.0);circle(c,cx+(float)Math.cos(angle)*r,cy+(float)Math.sin(angle)*r,r*.06f,WHITE);}
        center(c,hasSpeed?Integer.toString(speed):"—",cx,cy-r*.02f,r*.67f,WHITE,true,r*1.3f);
        center(c,"km/h",cx,cy+r*.30f,r*.21f,MUTED,false,r*1.2f);
        if(car!=null){float w=Math.min(W*.63f,H*.75f),h=w*car.getHeight()/car.getWidth();if(h>H*.34f){h=H*.34f;w=h*car.getWidth()/car.getHeight();}
            float y=H*.66f; c.drawBitmap(car,null,new RectF(cx-w/2,y-h*.28f,cx+w/2,y+h*.72f),p);}
        float f=Math.min(W*.035f,H*.07f);
        label(c,s(R.string.car_trip),W*.06f,H*.79f,f,W*.25f);
        text(c,String.format(Locale.US,"%.1f km",data.tripKm),W*.06f,H*.89f,f*1.1f,WHITE,true,Paint.Align.LEFT,W*.27f);
        text(c,s(R.string.car_odo),W*.94f,H*.79f,f,MUTED,false,Paint.Align.RIGHT,W*.2f);text(c,"—",W*.94f,H*.89f,f*1.1f,WHITE,true,Paint.Align.RIGHT,W*.2f);
        if(!hasSpeed){center(c,s(R.string.car_location),cx,H*.97f,Math.min(5.2f,W*.045f),MUTED,false,W*.75f);target(0,0,W,H,()->data.requestLocation(launcher));}
    }
    private void map(Canvas c){
        float pad=3,top=Math.min(H*.20f,19),bottom=H-3;
        mapArea=new RectF(pad,top+2,W-pad,bottom);
        int loaded=map.draw(c,mapArea,data,Math.max(.5f,Math.min(2f,getResources().getDisplayMetrics().density/scale)));
        panel(c,pad,pad,W-pad,top,5,0xff101f31,0xff18314b,false);
        float f=Math.min(top*.46f,W*.075f);icon(c,R.drawable.car_icon_search,pad+top*.5f,top*.56f,top*.55f,CYAN);
        text(c,data.destination.isEmpty()?s(R.string.car_where):data.destination,pad+top,top*.72f,f,WHITE,false,Paint.Align.LEFT,W-top*2.5f);
        actionIcon(c,R.drawable.car_icon_mic,W-top*.55f,top*.56f,top*.50f,CYAN,this::search);
        target(0,0,W,top+2,this::search);
        float b=Math.min(15,Math.min(W,H)*.18f),x=W-b*.70f,y=top+b*.9f;
        mapButton(c,R.drawable.car_icon_add,x,y,b,()->{map.zoom=Math.min(18,map.zoom+1);invalidate();});
        mapButton(c,R.drawable.car_icon_minus,x,y+b*1.15f,b,()->{map.zoom=Math.max(3,map.zoom-1);invalidate();});
        mapButton(c,R.drawable.car_icon_compass,x,y+b*2.30f,b,()->{map.follow=true;if(!data.validLocation())data.requestLocation(launcher);invalidate();});
        if(!data.route.isEmpty()) {panel(c,4,H-17,Math.min(W*.6f,56),H-8,3,0xff18314b,0xff19374c,true);center(c,s(R.string.car_end_route),Math.min(W*.6f,56)/2+2,H-10,5,WHITE,true,W*.5f);target(3,H-19,W*.6f,12,data::clearRoute);}
        if(!data.routeStatus.isEmpty())center(c,data.routeStatus,W*.5f,H*.77f,5.6f,WHITE,true,W*.75f);
        if(loaded==0)center(c,s(R.string.car_map_loading),W*.5f,H*.52f,6,WHITE,true,W*.75f);
        if(!data.validLocation())label(c,s(R.string.car_location),5,top+12,5.5f,W*.65f);
        panel(c,3,H-7,W-3,H-2,1,0xcc08141e,0xcc08141e,false);
        text(c,s(R.string.car_map_attribution),5,H-3.1f,3.8f,MUTED,false,Paint.Align.LEFT,W-10);
    }
    private void mapButton(Canvas c,int res,float x,float y,float b,Runnable r){panel(c,x-b/2,y-b/2,x+b/2,y+b/2,4,0xee102236,0xee172c42,true);actionIcon(c,res,x,y,b*.58f,WHITE,r);}
    private void media(Canvas c){
        float art=Math.min(H*.43f,W*.30f),x=5,y=H*.09f;
        panel(c,x,y,x+art,y+art,6,0xff163a63,0xff0a2039,true);
        if(data.artwork!=null)c.drawBitmap(data.artwork,null,new RectF(x+1,y+1,x+art-1,y+art-1),p);else icon(c,R.drawable.car_icon_music,x+art/2,y+art/2,art*.65f,CYAN);
        float tx=x+art+5;
        text(c,data.title.isEmpty()?s(R.string.car_no_media):data.title,tx,H*.29f,Math.min(H*.14f,W*.09f),WHITE,true,Paint.Align.LEFT,W-tx-4);
        label(c,data.artist.isEmpty()?s(R.string.car_music):data.artist,tx,H*.44f,Math.min(H*.11f,W*.07f),W-tx-4);
        target(0,0,W,H*.53f,()->{if(data.title.isEmpty())open(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));else launchMusic();});
        float cy=H*.75f,sz=Math.min(H*.23f,W*.18f);
        actionIcon(c,R.drawable.car_icon_prev,W*.25f,cy,sz*.82f,WHITE,()->data.media(KeyEvent.KEYCODE_MEDIA_PREVIOUS));
        circle(c,W*.5f,cy,sz*.77f,0xff185893);actionIcon(c,data.playing?R.drawable.car_icon_pause:R.drawable.car_icon_play,W*.5f,cy,sz,WHITE,()->data.media(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE));
        actionIcon(c,R.drawable.car_icon_next,W*.75f,cy,sz*.82f,WHITE,()->data.media(KeyEvent.KEYCODE_MEDIA_NEXT));
        if(data.progress>=0){
            p.setColor(0xff36566d);c.drawRoundRect(new RectF(W*.15f,H*.94f,W*.85f,H*.955f),1,1,p);
            p.setColor(CYAN);c.drawRoundRect(new RectF(W*.15f,H*.94f,W*(.15f+.70f*data.progress),H*.955f),1,1,p);
        }
    }
    private void weather(Canvas c){
        float size=Math.min(W*.34f,H*.56f),x=W*.23f,y=H*.48f;
        int image=data.weatherCode<0?R.drawable.weather_none_available:data.weatherCode==0?R.drawable.weather_01:data.weatherCode<=3?R.drawable.weather_02:data.weatherCode<=48?R.drawable.weather_50:data.weatherCode<=67?R.drawable.weather_10:data.weatherCode<=77?R.drawable.weather_13:R.drawable.weather_11;
        Drawable d=icons.get(image);if(d==null){d=getResources().getDrawable(image,getContext().getTheme()).mutate();icons.put(image,d);}
        d.setBounds((int)(x-size/2),(int)(y-size/2),(int)(x+size/2),(int)(y+size/2));d.draw(c);
        float tx=W*.44f;
        text(c,data.temperature.isEmpty()?"—":data.temperature,tx,H*.49f,Math.min(H*.31f,W*.23f),WHITE,true,Paint.Align.LEFT,W-tx-3);
        label(c,data.city.isEmpty()?s(R.string.car_no_weather):data.city,tx,H*.68f,Math.min(H*.12f,W*.09f),W-tx-3);
        label(c,data.weatherError?s(R.string.car_weather_unavailable):data.weather,tx,H*.82f,Math.min(H*.10f,W*.07f),W-tx-3);
        target(0,0,W,H,()->ask(s(R.string.car_choose_city),data.city,data::setCity));
    }
    private int iconFor(Kind k){switch(k){
        case APPS:return R.drawable.car_icon_apps;case MAPS:return R.drawable.car_icon_nav;case MUSIC:return R.drawable.car_icon_music;case PHONE:return R.drawable.car_icon_phone;case VIDEO:return R.drawable.car_icon_youtube;case SETTINGS:return R.drawable.ic_setting;case ADD:return R.drawable.car_icon_add;default:return R.drawable.car_icon_car;}}
    private int colorFor(Kind k){switch(k){case MUSIC:return 0xffbd88ff;case PHONE:return 0xff52dd93;case VIDEO:return 0xffff6177;case SETTINGS:return 0xffa5bacc;default:return CYAN;}}
    private void shortcut(Canvas c){
        String assigned=CarWidgetRegistry.assignedApp(getContext(),id);ComponentName component=ComponentName.unflattenFromString(assigned);Drawable appIcon=null;String title=s(kind.label);
        if(component!=null)try{ActivityInfo a=getContext().getPackageManager().getActivityInfo(component,0);appIcon=a.loadIcon(getContext().getPackageManager());title=a.loadLabel(getContext().getPackageManager()).toString();}catch(PackageManager.NameNotFoundException ignored){}
        float sz=Math.min(H*.52f,W*.39f),cx=W*.5f,cy=H*.44f;int color=colorFor(kind);
        circle(c,cx,cy,sz*.67f,0xff13324e);if(appIcon!=null){appIcon.setBounds((int)(cx-sz/2),(int)(cy-sz/2),(int)(cx+sz/2),(int)(cy+sz/2));appIcon.draw(c);}else icon(c,iconFor(kind),cx,cy,sz,color);
        center(c,title,cx,H*.83f,Math.min(H*.17f,W*.13f),WHITE,true,W*.93f);
        final ComponentName app=component;target(0,0,W,H,()->{if(app!=null)open(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(app));else activate(kind);});
    }
    private void nav(Canvas c){
        int[] icons={R.drawable.car_icon_home,R.drawable.car_icon_apps,R.drawable.car_icon_music,R.drawable.car_icon_nav,R.drawable.car_icon_phone,R.drawable.car_icon_car};
        Runnable[] actions={launcher::goToCarHome,()->launcher.showAppsView(true,false),this::launchMusic,this::search,()->activate(Kind.PHONE),launcher::goToCarHome};
        boolean vertical=H>W;float step=(vertical?H:W)/6;
        for(int i=0;i<6;i++){float x=vertical?W/2:step*(i+.5f),y=vertical?step*(i+.5f):H/2,sz=Math.min(Math.min(W,H)*.50f,step*.57f);
            if(i==0)circle(c,x,y,sz*.82f,0xff13486a);icon(c,icons[i],x,y,sz,i==0?CYAN:WHITE);
            target(vertical?0:step*i,vertical?step*i:0,vertical?W:step,vertical?step:H,actions[i]);}
    }
    private void activate(Kind k){
        switch(k){
            case APPS:launcher.showAppsView(true,false);break;
            case MAPS:search();break;
            case MUSIC:launchMusic();break;
            case PHONE:open(new Intent(Intent.ACTION_DIAL));break;
            case VIDEO:open(new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.youtube.com/")).setPackage("com.google.android.youtube"),new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.youtube.com/")));break;
            case SETTINGS:headerAction(HeaderActionActivity.LAUNCHER_SETTINGS);break;
            case ADD:new AlertDialog.Builder(launcher).setItems(new String[]{s(R.string.car_choose_app),s(R.string.car_configure)},(d,i)->{if(i==0)chooseApp();else launcher.showCarWidgetPicker();}).show();break;
        }
    }
    private void launchMusic(){open(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MUSIC),new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));}
    private void search(){ask(s(R.string.car_search_destination),"",query->{if(!data.validLocation()){data.requestLocation(launcher);open(new Intent(Intent.ACTION_VIEW,Uri.parse("geo:0,0?q="+Uri.encode(query))));}else data.searchRoute(query);});}
    private void configureHeader(){open(new Intent(launcher,HeaderConfigActivity.class).setAction(AppWidgetManager.ACTION_APPWIDGET_CONFIGURE).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id));}
    private void headerAction(String action){open(new Intent(launcher,HeaderActionActivity.class).setAction(action));}
    private void open(Intent... intents){for(Intent i:intents)try{launcher.startActivity(i);return;}catch(RuntimeException ignored){}Toast.makeText(launcher,R.string.car_no_app,Toast.LENGTH_SHORT).show();}
    private interface Answer{void accept(String s);}
    private void ask(String title,String previous,Answer answer){EditText input=new EditText(launcher);input.setSingleLine(true);input.setText(previous);
        new AlertDialog.Builder(launcher).setTitle(title).setView(input).setNegativeButton(android.R.string.cancel,null).setPositiveButton(android.R.string.ok,(d,w)->{String value=input.getText().toString().trim();if(!value.isEmpty())answer.accept(value);}).show();}
    private void chooseApp(){
        PackageManager pm=getContext().getPackageManager();List<ResolveInfo> apps=pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),0);
        Collections.sort(apps,new ResolveInfo.DisplayNameComparator(pm));String[] names=new String[apps.size()];for(int i=0;i<names.length;i++)names[i]=apps.get(i).loadLabel(pm).toString();
        new AlertDialog.Builder(launcher).setTitle(R.string.car_choose_app).setItems(names,(d,i)->{ActivityInfo a=apps.get(i).activityInfo;CarWidgetRegistry.assignApp(getContext(),id,new ComponentName(a.packageName,a.name).flattenToString());invalidate();}).show();
    }
    @Override public boolean onTouchEvent(android.view.MotionEvent e){
        float x=e.getX()/scale,y=e.getY()/scale;
        switch(e.getActionMasked()){
            case MotionEvent.ACTION_DOWN:downX=lastX=x;downY=lastY=y;moved=false;return true;
            case MotionEvent.ACTION_MOVE:
                if(Math.hypot(x-downX,y-downY)*scale>ViewConfiguration.get(getContext()).getScaledTouchSlop())moved=true;
                if(moved&&map!=null&&mapArea!=null&&mapArea.contains(downX,downY)){
                    ((View)getParent()).cancelLongPress();getParent().requestDisallowInterceptTouchEvent(true);map.pan(x-lastX,y-lastY,Math.max(.5f,Math.min(2f,getResources().getDisplayMetrics().density/scale)));invalidate();}
                lastX=x;lastY=y;return true;
            case MotionEvent.ACTION_UP:
                if(!moved){performClick();for(int i=targets.size()-1;i>=0;i--){Target t=targets.get(i);if(t.rect.contains(x,y)){t.action.run();break;}}}
                return true;
            case MotionEvent.ACTION_CANCEL:moved=true;return true;
            default:return true;
        }
    }
    @Override public boolean performClick(){super.performClick();return true;}
}
