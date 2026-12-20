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
import ch.deletescape.lawnchair.widget.car.CarDockPreferences.Destination;
import ch.deletescape.lawnchair.widget.car.CarDockPreferences.Slot;
import ch.deletescape.lawnchair.widget.car.CarDockPreferences.Style;

/** Artwork and responsive native drawing for each separately editable workspace widget. */
final class CarWidgetSurface extends View {
    private static final int WHITE=0xffecf6ff, MUTED=0xff9baec3, CYAN=0xff50d3ff, BLUE=0xff38a5ff;
    private static final int LINE_INK=0xff23293d,LINE_MUTED=0xff53627b,LINE_BLUE=0xff5349e4,LINE_MIST=0xffedf4fe;
    private static final int INK=0xff432619, SAND_MUTED=0xff754c35, TERRACOTTA=0xffa34725, CREAM=0xfffdf0dc;
    private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
    private final Map<Integer,Drawable> icons=new HashMap<>();
    private final Map<ComponentName,Drawable> dockAppIcons=new HashMap<>();
    private static Bitmap car;
    private static Typeface regular, bold, arabic, arabicBold;
    private final RectF panelBounds = new RectF();
    private final Path clip = new Path();
    private float radius;
    private boolean rtl() {
        return getResources().getConfiguration().getLayoutDirection() == View.LAYOUT_DIRECTION_RTL;
    }
    private final Launcher launcher;
    private final Kind kind;
    Kind widgetKind(){ return kind; }
    Launcher launcher(){return launcher;}
    private Style dockPreview;
    private Style cachedDockStyle;
    void setDockPreview(Style style){dockPreview=style;setClickable(false);setFocusable(false);}

    void refreshShortcutIcons(){dockAppIcons.clear();cachedDockStyle=null;invalidate();}
    void showWidgetEditor(){ if(kind==Kind.NAVIGATION)CarDockEditor.show(this,id);else if(CarWidgetRegistry.isShortcut(kind))chooseApp(); }
    private final int id;
    private final CarData data;
    private final CarMapTiles map;
    private final ArrayList<Target> targets=new ArrayList<>();
    private float W,H,scale,downX,downY,lastX,lastY;
    private boolean moved;
    private float pinchStart;
    private boolean pinching;
    private RectF mapArea;
    private static final class Target { final RectF rect;final Runnable action;Target(RectF r,Runnable a){rect=r;action=a;} }
    CarWidgetSurface(Context c,int id,Kind kind){
        super(c);launcher=Launcher.getLauncher(c);this.id=id;this.kind=kind;data=CarData.get(c);
        map=kind==Kind.MAP?new CarMapTiles(c,this::postInvalidate):null;
        if (regular == null) {
            regular = Typeface.createFromAsset(c.getAssets(), "car-fonts/NotoSans-Regular.ttf");
            bold = Typeface.createFromAsset(c.getAssets(), "car-fonts/NotoSans-Bold.ttf");
            arabic = Typeface.createFromAsset(c.getAssets(), "car-fonts/NotoSansArabic-Regular.ttf");
            arabicBold = Typeface.createFromAsset(c.getAssets(), "car-fonts/NotoSansArabic-Bold.ttf");
        }
        setClickable(true);setFocusable(true);setContentDescription(c.getString(kind.label));
        if(kind==Kind.SPEED&&car==null)car=BitmapFactory.decodeResource(getResources(),R.drawable.car_front);
    }
    private String s(int r){return getResources().getString(r);}
    private boolean landscape(){return getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;}
    @Override protected void onDraw(Canvas canvas){
        super.onDraw(canvas);if(getWidth()<4||getHeight()<4)return;
        scale=Math.min(getWidth(),getHeight())/100f;W=getWidth()/scale;H=getHeight()/scale;
        targets.clear();canvas.save();canvas.scale(scale,scale);
        String currentTheme=ch.deletescape.lawnchair.CarEditionLayout.activeTheme(getContext());
        if(ch.deletescape.lawnchair.CarEditionLayout.isNewSkin(currentTheme) && kind!=Kind.SPEED){
            drawVariant(canvas,currentTheme);
            canvas.restore();
            return;
        }
        if (ch.deletescape.lawnchair.CarEditionLayout.isPulse(getContext()) && kind != Kind.MAP) {
            drawPulseTheme(canvas);
            canvas.restore();
            return;
        }
        if (ch.deletescape.lawnchair.CarEditionLayout.isLine(getContext())
                && kind != Kind.MAP && kind != Kind.SPEED) {
            drawLineTheme(canvas);
            canvas.restore();
            return;
        }
        if (ch.deletescape.lawnchair.CarEditionLayout.isRaml(getContext())
                && kind != Kind.MAP && kind != Kind.SPEED) {
            drawRaml(canvas);
            canvas.restore();
            return;
        }
        boolean portraitHero=kind==Kind.SPEED&&!landscape()&&W>H*1.20f;
        boolean portraitDock=kind==Kind.NAVIGATION&&W>H;
        radius=kind==Kind.HEADER?Math.min(H*.46f,42):Math.min(10,Math.min(W,H)*.15f);
        if(portraitDock){radius=Math.min(H*.28f,24);panelBounds.set(4,H*.10f,W-4,H*.86f);}
        else panelBounds.set(1.3f,1.3f,W-1.3f,H-1.3f);
        clip.reset();clip.addRoundRect(panelBounds,radius,radius,Path.Direction.CW);
        canvas.save();canvas.clipPath(clip);
        int top=0xff050e1c,bottom=0xff101d31;
        switch(kind){
            case HEADER:top=0x97020711;bottom=0xbb050d19;break;
            case MAP:top=0xff030b15;bottom=0xff081d31;break;
            case NAVIGATION:top=0xff020813;bottom=0xff091728;break;
            case MEDIA:top=0xff2a1d37;bottom=0xff071a30;break;
            case WEATHER:top=0xff143047;bottom=0xff070e1a;break;
            case MUSIC:top=0xff201b35;break;
            default:break;
        }
        if(kind==Kind.HEADER){
            HeaderPreferences.Style style=HeaderPreferences.read(getContext(),id,landscape());
            if(style.background==1){top=0xff161b23;bottom=0xff242b33;}
            else if(style.background==2){top=0x44102030;bottom=0x33102030;}
        }
        if(!portraitHero)panel(canvas,panelBounds.left,panelBounds.top,
                panelBounds.right,panelBounds.bottom,radius,top,bottom,false);
        switch(kind){
            case HEADER:header(canvas);break;
            case CLOCK:clock(canvas,WHITE,MUTED);break;
            case ROAD_STATUS:roadStatus(canvas);break;
            case SPEED:speed(canvas);break;
            case MAP:map(canvas);break;
            case MEDIA:media(canvas);break;
            case WEATHER:weather(canvas);break;
            case NAVIGATION:nav(canvas);break;
            default:shortcut(canvas);break;
        }
        canvas.restore();
        if(!portraitHero){
            if(kind==Kind.NAVIGATION)dockRim(canvas);else rim(canvas,panelBounds,radius);
        }
        canvas.restore();
    }
    private static final int GOLD=0xffffd99f, ORBIT_ACCENT=0xffddf45a, SIDE_INK=0xff2a2318,
            SIDE_CREAM=0xfff7edd8, LCD_INK=0xffd5e494;
    private boolean gold(String theme){return "gold_road".equals(theme);}
    private boolean orbit(String theme){return "orbit".equals(theme);}
    private boolean sideA(String theme){return "side_a".equals(theme);}
    private int variantAccent(String theme){return gold(theme)?GOLD:orbit(theme)?ORBIT_ACCENT:0xffa33326;}
    private int variantInk(String theme){return sideA(theme)?SIDE_INK:0xfff3f7fb;}

    private void drawVariant(Canvas c,String theme){
        boolean gold=gold(theme),orbit=orbit(theme),side=sideA(theme);
        int ink=variantInk(theme),accent=variantAccent(theme);
        if(kind==Kind.HEADER){
            HeaderPreferences.Style st=HeaderPreferences.read(getContext(),id,landscape());
            HeaderStatus status=HeaderStatus.read(getContext());
            String name=gold?s(R.string.car_theme_gold_road):"AutoSmart   /   "+s(ch.deletescape.lawnchair.CarEditionLayout.themeLabel(theme));
            if(gold){
                Path path=new Path();float y=H*.27f;
                path.moveTo(1,y);path.lineTo(W*.16f,y);
                path.cubicTo(W*.19f,y,W*.19f,H*.89f,W*.24f,H*.89f);
                path.lineTo(W*.62f,H*.89f);path.cubicTo(W*.67f,H*.89f,W*.67f,y,W*.70f,y);
                path.lineTo(W*.72f,y);
                p.setColor(GOLD);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(.88f);
                c.drawPath(path,p);p.setStyle(Paint.Style.FILL);
                center(c,name,W*.44f,H*.61f,Math.min(H*.37f,W*.085f),GOLD,true,W*.37f);
            }else{
                text(c,name,W*.043f,H*.67f,Math.min(H*.36f,W*.089f),ink,true,Paint.Align.LEFT,W*.62f);
            }
            float next=W*.81f;
            if(st.shows(HeaderPreferences.CLOCK))
                text(c,DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()),W*.98f,H*.65f,
                        Math.min(H*.32f,W*.07f),ink,true,Paint.Align.RIGHT,W*.19f);
            if(st.shows(HeaderPreferences.BLUETOOTH)){
                actionIcon(c,R.drawable.autosmart_header_bluetooth,next,H*.5f,H*.34f,
                        status.bluetooth==1?accent:ink,()->headerAction(HeaderActionActivity.BLUETOOTH));
                next-=H*.60f;
            }
            if(st.shows(HeaderPreferences.NETWORK))
                actionIcon(c,status.network==HeaderStatus.MOBILE?R.drawable.autosmart_header_mobile:R.drawable.autosmart_header_wifi,
                        next,H*.5f,H*.35f,status.network>0?accent:ink,()->headerAction(HeaderActionActivity.NETWORK));
            target(0,0,W*.60f,H,this::configureHeader);
            return;
        }
        if(kind==Kind.NAVIGATION){variantDock(c,theme);return;}
        if(CarWidgetRegistry.isShortcut(kind)){variantShortcut(c,theme);return;}
        float radius=Math.min(W,H)*.13f;
        if(side&&(kind==Kind.CLOCK||kind==Kind.WEATHER)){
            panel(c,1,1,W-1,H-1,radius,0xff1b1813,0xff424036,true);
            float d=Math.min(W,H)*.091f;
            panel(c,d,d,W-d,H-d,radius*.78f,0xff333d21,0xff202817,false);
        }else{
            panel(c,1,1,W-1,H-1,radius,side?0xff39362c:orbit?0xff282c2f:0xdc152d45,
                    side?0xff1f1d18:orbit?0xff171a1e:0xd805101e,false);
            p.setColor(side?0xff786b51:orbit?0xff454b4d:0xff325170);
            p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(.8f);
            c.drawRoundRect(1,1,W-1,H-1,radius,radius,p);p.setStyle(Paint.Style.FILL);
        }
        switch(kind){
            case CLOCK:clock(c,side?LCD_INK:ink,side?0xffbac778:0xffc2cede);break;
            case WEATHER:
                icon(c,R.drawable.car_icon_cloud,W*.245f,H*.40f,Math.min(W*.28f,H*.34f),side?LCD_INK:accent);
                center(c,data.temperature.isEmpty()?"—":data.temperature,W*.65f,H*.49f,
                        Math.min(H*.31f,W*.24f),side?LCD_INK:ink,true,W*.58f);
                center(c,data.city.isEmpty()?s(R.string.car_no_weather):data.city,W*.50f,H*.78f,
                        Math.min(H*.15f,W*.118f),side?LCD_INK:ink,false,W*.9f);
                target(0,0,W,H,()->ask(s(R.string.car_choose_city),data.city,data::setCity));break;
            case MAP:
                c.save();Path mapClip=new Path();mapClip.addRoundRect(new RectF(1,1,W-1,H-1),radius,radius,Path.Direction.CW);
                c.clipPath(mapClip);map(c);c.restore();break;
            case ROAD_STATUS:roadStatus(c);break;
            case MEDIA:variantMedia(c,theme);break;
            default:variantShortcut(c,theme);break;
        }
    }

    private void roadStatus(Canvas c) {
        HeaderStatus st=HeaderStatus.read(getContext());
        icon(c,R.drawable.car_icon_car,W*.19f,H*.49f,Math.min(W*.28f,H*.57f),0xffebf5ff);
        p.setColor(0xff294258);p.setStrokeWidth(.75f);c.drawLine(W*.36f,H*.19f,W*.36f,H*.81f,p);
        float size=Math.min(H*.33f,W*.13f);
        actionIcon(c,R.drawable.car_icon_pin,W*.48f,H*.41f,size,st.gps==1?CYAN:0xff7e8a97,()->headerAction(HeaderActionActivity.GPS));
        icon(c,R.drawable.car_gold_engine,W*.68f,H*.41f,size,0xffa9a194);
        actionIcon(c,st.network==HeaderStatus.MOBILE?R.drawable.autosmart_header_mobile:R.drawable.autosmart_header_wifi,
                W*.87f,H*.41f,size,st.network>0?CYAN:0xff7e8a97,()->headerAction(HeaderActionActivity.NETWORK));
        p.setColor(st.gps==1?CYAN:0xff637083);c.drawRoundRect(W*.42f,H*.68f,W*.54f,H*.71f,2,2,p);
        p.setColor(0xff637083);c.drawRoundRect(W*.62f,H*.68f,W*.74f,H*.71f,2,2,p);
        p.setColor(st.network>0?BLUE:0xff637083);c.drawRoundRect(W*.81f,H*.68f,W*.93f,H*.71f,2,2,p);
        target(W*.59f,H*.22f,W*.18f,H*.57f,
                ()->Toast.makeText(launcher,R.string.car_gold_no_obd,Toast.LENGTH_SHORT).show());
    }

    private void variantShortcut(Canvas c,String theme){
        boolean gold=gold(theme),orbit=orbit(theme),side=sideA(theme),red=side&&kind==Kind.MUSIC;
        int ink=red?SIDE_CREAM:variantInk(theme);
        float u=Math.min(W,H),r=u*.128f;
        if(side){
            panel(c,u*.045f,u*.10f,W-u*.045f,H-u*.035f,r,0xff74634b,0xff3d3324,false);
            panel(c,u*.045f,u*.035f,W-u*.045f,H-u*.083f,r,red?0xffd38e7c:0xfffff2d7,red?0xff63251e:0xffa08e68,false);
            panel(c,u*.078f,u*.072f,W-u*.078f,H-u*.13f,r*.80f,red?0xff913a30:0xfffaecd0,red?0xff6e2a22:0xffdfcfad,false);
            circle(c,W-u*.16f,H-u*.22f,u*.029f,red?0xffedb7a1:0xff9c8b6a);
        }else{
            int top=orbit?0xff282c2f:0xff112c48,bottom=orbit?0xff191c20:0xff071724;
            if(gold){
                switch(kind){
                    case MUSIC:top=0xff5c317c;bottom=0xff26133e;break;
                    case PHONE:top=0xff166638;bottom=0xff092b21;break;
                    case RADIO:top=0xff73521e;bottom=0xff33200c;break;
                    case VIDEO:top=0xff822e29;bottom=0xff3d1516;break;
                    default:break;
                }
            }
            panel(c,2,2,W-2,H-2,r,top,bottom,false);
            p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(.9f);p.setColor(gold?colorFor(kind):0xff454b4d);
            c.drawRoundRect(2,2,W-2,H-2,r,r,p);p.setStyle(Paint.Style.FILL);
        }
        ComponentName chosen=ComponentName.unflattenFromString(CarWidgetRegistry.assignedApp(getContext(),id));
        Drawable actual=null;String label=s(kind.label);
        if(chosen!=null)try{
            ActivityInfo ai=getContext().getPackageManager().getActivityInfo(chosen,0);
            label=ai.loadLabel(getContext().getPackageManager()).toString();
            actual=ai.loadIcon(getContext().getPackageManager());
        }catch(PackageManager.NameNotFoundException ignored){}
        boolean wide=W>H*2.45f;
        float cx=wide?W*.21f:W*.5f,cy=gold?H*.5f:wide?H*.47f:H*.38f;
        float size=Math.min(W*.44f,H*(gold?.53f:.4f));
        if(actual!=null){
            actual.setBounds((int)(cx-size/2),(int)(cy-size/2),(int)(cx+size/2),(int)(cy+size/2));actual.draw(c);
        }else if(gold&&kind==Kind.VIDEO)artworkIcon(c,R.drawable.car_icon_youtube_color,cx,cy,size);
        else icon(c,iconFor(kind),cx,cy,size,orbit?colorFor(kind):gold&&kind==Kind.RADIO?GOLD:ink);
        if(!gold){
            if(wide)text(c,label,W*.37f,H*.56f,Math.min(H*.27f,W*.13f),ink,true,Paint.Align.LEFT,W*.58f);
            else center(c,label,W*.50f,H*.77f,Math.min(H*.19f,W*.17f),ink,true,W*.88f);
        }
        target(0,0,W,H,()->{
            if(chosen!=null)open(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(chosen));
            else activate(kind);
        });
    }

    private void variantMedia(Canvas c,String theme){
        boolean side=sideA(theme),wide=W>H*1.85f;
        int accent=variantAccent(theme),ink=side?SIDE_CREAM:variantInk(theme);
        float artW=wide?Math.min(W*.19f,H*.70f):W*.65f;
        float h=wide?artW:Math.min(H*.30f,artW*.58f);
        float x=wide?W*.05f:(W-artW)/2, y=wide?(H-h)/2:H*.26f;
        RectF box=new RectF(x,y,x+artW,y+h);
        if(data.artwork!=null){
            c.save();Path mask=new Path();mask.addRoundRect(box,7,7,Path.Direction.CW);
            c.clipPath(mask);c.drawBitmap(data.artwork,null,box,p);c.restore();
        }else if(side)drawCassette(c,box);
        else{
            panel(c,box.left,box.top,box.right,box.bottom,7,0xff162c47,0xff070f1a,false);
            if(gold){
                float[] amp={.14f,.32f,.70f,.45f,.80f,.25f,.48f,.22f};
                for(int i=0;i<amp.length;i++){
                    float bx=box.left+box.width()*(i+1)/9, off=box.height()*amp[i]*.37f;
                    p.setColor(i%2==0?CYAN:0xff8672d8);p.setStrokeWidth(1.1f);
                    c.drawLine(bx,box.centerY()-off,bx,box.centerY()+off,p);
                }
            }else icon(c,R.drawable.car_icon_music,box.centerX(),box.centerY(),h*.46f,accent);
        }
        float tx=wide?box.right+W*.028f:W*.08f,tw=wide?W*.61f-tx:W*.84f;
        String title=data.title.isEmpty()?s(R.string.car_music):data.title;
        String artist=data.artist.isEmpty()?s(R.string.car_no_media):data.artist;
        text(c,title,tx,H*(wide?.42f:.132f),Math.min(H*.205f,W*.102f),ink,true,Paint.Align.LEFT,Math.max(3,tw));
        text(c,artist,tx,H*(wide?.67f:.225f),Math.min(H*.16f,W*.079f),ink,false,Paint.Align.LEFT,Math.max(3,tw));
        target(0,0,wide?W*.60f:W,wide?H:H*.63f,()->{
            if(data.title.isEmpty())open(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
            else launchMusic();
        });
        float cy=H*(wide?.53f:.77f),playX=W*(wide?.80f:.5f), dx=W*(wide?.126f:.25f);
        float sz=Math.min(dx*.57f,H*.267f);
        actionIcon(c,R.drawable.car_icon_prev,playX-dx,cy,sz,ink,()->data.media(KeyEvent.KEYCODE_MEDIA_PREVIOUS));
        if(orbit)circle(c,playX,cy,sz*.90f,accent);
        else{
            p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(.95f);p.setColor(gold?GOLD:SIDE_CREAM);
            c.drawCircle(playX,cy,sz*.91f,p);p.setStyle(Paint.Style.FILL);
        }
        actionIcon(c,data.playing?R.drawable.car_icon_pause:R.drawable.car_icon_play,playX,cy,sz,
                orbit?0xff161a10:ink,()->data.media(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE));
        actionIcon(c,R.drawable.car_icon_next,playX+dx,cy,sz,ink,()->data.media(KeyEvent.KEYCODE_MEDIA_NEXT));
        if(gold&&data.progress>=0){
            float x1=wide?W*.59f:W*.14f,x2=W*.95f,y1=H*(wide?.15f:.91f);
            p.setStrokeWidth(1.8f);p.setColor(0xff4b6379);c.drawLine(x1,y1,x2,y1,p);
            p.setColor(GOLD);c.drawLine(x1,y1,x1+(x2-x1)*data.progress,y1,p);
        }
    }

    private void drawCassette(Canvas c,RectF b){
        float w=b.width(),h=b.height();
        panel(c,b.left,b.top,b.right,b.bottom,h*.12f,0xfff0e2c4,0xff9f8c67,false);
        float x=b.left,y=b.top;
        panel(c,x+w*.14f,y+h*.27f,x+w*.86f,y+h*.655f,h*.10f,0xff302923,0xff4b4032,false);
        for(int i=0;i<2;i++){
            float xx=x+w*(i==0?.27f:.73f),yy=y+h*.46f,r=h*.128f;
            circle(c,xx,yy,r,0xffc2aa84);circle(c,xx,yy,r*.62f,0xff342c22);circle(c,xx,yy,r*.23f,0xffe4d0a7);
        }
        p.setColor(0xff86382e);c.drawRoundRect(x+w*.23f,y+h*.74f,x+w*.77f,y+h*.80f,h*.017f,h*.017f,p);
    }

    private void variantDock(Canvas c,String theme){
        if(dockPreview==null&&cachedDockStyle==null)cachedDockStyle=CarDockPreferences.read(getContext(),id);
        Style st=dockPreview==null?cachedDockStyle:dockPreview;
        boolean vertical=H>W;boolean side=sideA(theme);boolean gold=gold(theme);
        float u=Math.min(W,H),step=(vertical?H:W)/st.count;
        panel(c,1,1,W-1,H-1,u*.23f,side?0xffaa9777:gold?0xff132b42:0xff22272b,
                side?0xff75664e:gold?0xff051220:0xff0e1115,false);
        float multiplier=st.iconSize==0?.78f:st.iconSize==2?1.2f:1;
        for(int i=0;i<st.count;i++){
            Slot slot=st.slots[i];
            float x=vertical?W*.5f:step*(i+.5f), y=vertical?step*(i+.5f):H*.50f;
            float size=Math.min(step*.47f,u*.41f)*multiplier;
            boolean active=slot.destination==Destination.HOME;
            float halfW=vertical?W*.42f:step*.46f,halfH=vertical?step*.44f:H*.37f;
            if(side||active){
                int a=side?0xfffbefd5:gold?0xff413b2e:0xff323c19;
                int b=side?0xffdacfaf:gold?0xff122438:0xff1f2813;
                panel(c,x-halfW,y-halfH,x+halfW,y+halfH,u*.13f,a,b,false);
                if(active&&!side){
                    p.setColor(variantAccent(theme));
                    if(vertical)c.drawRect(x-halfW,y-halfH*.66f,x-halfW+u*.035f,y+halfH*.66f,p);
                    else c.drawRect(x-halfW*.53f,y+halfH-u*.026f,x+halfW*.53f,y+halfH,p);
                }
            }
            int res=slot.icon==CarDockPreferences.AUTO_ICON?slot.destination.icon:Destination.values()[slot.icon].icon;
            Drawable app=null;
            if(slot.icon==CarDockPreferences.AUTO_ICON&&slot.destination==Destination.APP){
                ComponentName id=ComponentName.unflattenFromString(slot.component);
                if(id!=null){
                    if(!dockAppIcons.containsKey(id)){
                        try{dockAppIcons.put(id,getContext().getPackageManager().getActivityIcon(id));}
                        catch(PackageManager.NameNotFoundException err){dockAppIcons.put(id,null);}
                    }
                    app=dockAppIcons.get(id);
                }
            }
            if(app==null)icon(c,res,x,y,size,side?SIDE_INK:active?variantAccent(theme):variantInk(theme));
            else{
                app.setBounds((int)(x-size/2),(int)(y-size/2),(int)(x+size/2),(int)(y+size/2));
                app.draw(c);
            }
            if(dockPreview==null)target(vertical?0:i*step,vertical?i*step:0,
                    vertical?W:step,vertical?step:H,()->openDockSlot(slot));
        }
    }

    private void drawPulseTheme(Canvas c){
        ch.deletescape.lawnchair.CarPulsePalette a=ch.deletescape.lawnchair.CarPulsePalette.at(
                ch.deletescape.lawnchair.CarEditionLayout.pulsePalette(getContext()));
        if(kind==Kind.SPEED){pulseCluster(c,a);return;}
        if(kind==Kind.HEADER){
            HeaderPreferences.Style st=HeaderPreferences.read(getContext(),id,landscape());
            text(c,"AutoSmart  /  "+s(R.string.car_theme_pulse),W*.035f,H*.66f,
                    Math.min(H*.38f,W*.11f),a.ink,true,Paint.Align.LEFT,W*.58f);
            float x=W*.80f;
            if(st.shows(HeaderPreferences.CLOCK))
                text(c,DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()),W*.98f,H*.65f,
                        Math.min(H*.33f,W*.075f),a.ink,true,Paint.Align.RIGHT,W*.21f);
            if(st.shows(HeaderPreferences.BLUETOOTH)){
                actionIcon(c,R.drawable.autosmart_header_bluetooth,x,H*.5f,H*.34f,a.ink,
                        ()->headerAction(HeaderActionActivity.BLUETOOTH));x-=H*.75f;
            }
            if(st.shows(HeaderPreferences.NETWORK))
                actionIcon(c,R.drawable.autosmart_header_wifi,x,H*.5f,H*.34f,a.ink,
                        ()->headerAction(HeaderActionActivity.NETWORK));
            target(0,0,W*.54f,H,this::configureHeader);
            return;
        }
        float corner=Math.min(W,H)*.145f;
        panel(c,2,2,W-2,H-2,corner,a.panelTop,a.panelBottom,false);
        p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(.72f);p.setColor(a.rim);
        c.drawRoundRect(2,2,W-2,H-2,corner,corner,p);p.setStyle(Paint.Style.FILL);
        switch(kind){
            case MEDIA:pulseMedia(c,a);return;
            case NAVIGATION:pulseDock(c,a);return;
            case CLOCK:clock(c,a.ink,a.muted);return;
            case WEATHER:
                center(c,data.temperature.isEmpty()?"—":data.temperature,W*.5f,H*.49f,
                        Math.min(H*.3f,W*.23f),a.ink,true,W*.85f);
                center(c,data.city.isEmpty()?s(R.string.car_no_weather):data.city,W*.5f,H*.76f,
                        Math.min(H*.16f,W*.1f),a.muted,false,W*.87f);
                target(0,0,W,H,()->ask(s(R.string.car_choose_city),data.city,data::setCity));
                return;
            default:pulseShortcut(c,a);return;
        }
    }

    private void pulseCluster(Canvas c,ch.deletescape.lawnchair.CarPulsePalette a){
        boolean sideBySide=W>H*1.05f;
        float r=sideBySide?Math.min(H*.447f,W*.307f):Math.min(H*.35f,W*.462f);
        float x=sideBySide?Math.max(r+3,W*.355f):W*.5f;
        float y=sideBySide?H*.48f:Math.max(r+4,H*.397f);
        final boolean live=data.validLocation()&&data.location.hasSpeed()
                && !Float.isNaN(data.location.getSpeed()) && !Float.isInfinite(data.location.getSpeed());
        int speed=live?Math.max(0,Math.round(data.location.getSpeed()*3.6f)):0;
        pulseDial(c,a,x,y,r,false,live,speed);
        float sr=Math.min(r*.55f,Math.min(W,H)*.275f);
        float sx=sideBySide?Math.min(W-sr-4,x+r*.94f):W-sr-4;
        float sy=Math.min(H-sr-3,y+r*.66f);
        // This launcher has no verified live OBD RPM source. Never draw a dummy needle.
        pulseDial(c,a,sx,sy,sr,true,false,0);
        if(!live){
            target(0,0,W,H,()->data.requestLocation(launcher));
        }
    }

    private void pulseDial(Canvas c,ch.deletescape.lawnchair.CarPulsePalette a,float x,float y,float r,
                           boolean rpm,boolean available,int value){
        if(r<3)return;
        circle(c,x,y,r,a.background);
        p.setStyle(Paint.Style.STROKE);
        p.setShader(new LinearGradient(x-r,y-r,x+r,y+r,a.rim,a.panelBottom,Shader.TileMode.CLAMP));
        p.setStrokeWidth(Math.max(.65f,r*.064f));
        c.drawCircle(x,y,r*.946f,p);
        p.setShader(null);p.setStyle(Paint.Style.FILL);
        circle(c,x,y,r*.895f,a.dial);
        final int max=rpm?8:240, steps=rpm?32:60;
        for(int n=0;n<=steps;n++){
            boolean major=rpm?n%4==0:n%5==0;
            double turn=Math.toRadians(142+256*n/(double)steps);
            float cos=(float)Math.cos(turn),sin=(float)Math.sin(turn);
            float inner=r*(major?.744f:.802f),outer=r*.855f;
            p.setColor(rpm&&n>=28?a.red:major?a.ink:a.muted);
            p.setStrokeWidth(r*(major?.025f:.010f));
            c.drawLine(x+cos*inner,y+sin*inner,x+cos*outer,y+sin*outer,p);
            if(!rpm&&n%10==0)
                center(c,Integer.toString(n*max/steps),x+cos*r*.637f,y+sin*r*.637f+r*.045f,
                        r*.126f,a.ink,true,r*.39f);
        }
        if(available){
            double angle=Math.toRadians(142+256*Math.min(max,value)/(double)max);
            float dx=(float)Math.cos(angle),dy=(float)Math.sin(angle);
            Path needle=new Path();
            needle.moveTo(x+dx*r*.76f,y+dy*r*.76f);
            needle.lineTo(x-dx*r*.14f-dy*r*.026f,y-dy*r*.14f+dx*r*.026f);
            needle.lineTo(x-dx*r*.14f+dy*r*.026f,y-dy*r*.14f-dx*r*.026f);
            needle.close();p.setColor(a.accent);p.setStyle(Paint.Style.FILL);c.drawPath(needle,p);
        }
        circle(c,x,y,r*.077f,a.panelTop);
        if(rpm)center(c,"RPM",x,y-r*.13f,r*.205f,a.muted,true,r*1.04f);
        center(c,available?Integer.toString(value):"—",x,y+r*(rpm?.35f:.42f),
                r*(rpm?.53f:.34f),a.ink,true,r*1.34f);
        center(c,rpm?"×1000":"km/h",x,y+r*.64f,r*.144f,a.muted,false,r);
    }

    private void pulseShortcut(Canvas c,ch.deletescape.lawnchair.CarPulsePalette a){
        boolean wide=W>H*1.48f;
        String title=s(kind.label);
        ComponentName assigned=ComponentName.unflattenFromString(CarWidgetRegistry.assignedApp(getContext(),id));
        Drawable art=null;
        if(assigned!=null)try{
            ActivityInfo info=getContext().getPackageManager().getActivityInfo(assigned,0);
            art=info.loadIcon(getContext().getPackageManager());
            title=info.loadLabel(getContext().getPackageManager()).toString();
        }catch(PackageManager.NameNotFoundException ignored){}
        float cx=wide?W*.23f:W*.5f,cy=wide?H*.5f:H*.39f;
        float size=Math.min(H*.42f,W*(wide?.21f:.45f));
        if(art!=null){
            art.setBounds((int)(cx-size/2),(int)(cy-size/2),(int)(cx+size/2),(int)(cy+size/2));art.draw(c);
        }else icon(c,kind==Kind.MAPS?R.drawable.car_icon_pin:iconFor(kind),cx,cy,size,a.ink);
        if(wide)text(c,title,W*.37f,H*.57f,Math.min(H*.26f,W*.133f),
                a.ink,true,Paint.Align.LEFT,W*.58f);
        else center(c,title,cx,H*.81f,Math.min(H*.185f,W*.153f),a.ink,true,W*.9f);
        target(0,0,W,H,()->{
            if(assigned!=null)open(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(assigned));
            else activate(kind);
        });
    }
    private void pulseMedia(Canvas c,ch.deletescape.lawnchair.CarPulsePalette a){
        float cy=H*.5f,art=Math.min(H*.7f,W*.18f),left=W*.043f;
        RectF box=new RectF(left,cy-art/2,left+art,cy+art/2);
        panel(c,box.left,box.top,box.right,box.bottom,art*.15f,a.panelBottom,a.rim,false);
        if(data.artwork!=null){
            c.save();Path mask=new Path();mask.addRoundRect(box,art*.15f,art*.15f,Path.Direction.CW);
            c.clipPath(mask);c.drawBitmap(data.artwork,null,box,p);c.restore();
        } else icon(c,R.drawable.car_icon_music,box.centerX(),cy,art*.43f,a.accent);
        float tx=box.right+W*.027f,limit=W*.57f-tx;
        text(c,data.title.isEmpty()?s(R.string.car_music):data.title,tx,H*.45f,
                Math.min(H*.235f,W*.082f),a.ink,true,Paint.Align.LEFT,Math.max(1,limit));
        text(c,data.artist.isEmpty()?s(R.string.car_no_media):data.artist,tx,H*.69f,
                Math.min(H*.175f,W*.064f),a.muted,false,Paint.Align.LEFT,Math.max(1,limit));
        target(0,0,W*.57f,H,()->{
            if(data.title.isEmpty())open(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));else launchMusic();
        });
        float button=Math.min(W*.07f,H*.25f);
        p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(1.25f);p.setColor(a.accent);
        c.drawCircle(W*.785f,cy,button*.88f,p);p.setStyle(Paint.Style.FILL);
        actionIcon(c,R.drawable.car_icon_prev,W*.645f,cy,button,a.ink,()->data.media(KeyEvent.KEYCODE_MEDIA_PREVIOUS));
        actionIcon(c,data.playing?R.drawable.car_icon_pause:R.drawable.car_icon_play,W*.785f,cy,button,a.ink,
                ()->data.media(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE));
        actionIcon(c,R.drawable.car_icon_next,W*.925f,cy,button,a.ink,()->data.media(KeyEvent.KEYCODE_MEDIA_NEXT));
    }

    private void pulseDock(Canvas c,ch.deletescape.lawnchair.CarPulsePalette a){
        if(dockPreview==null&&cachedDockStyle==null)cachedDockStyle=CarDockPreferences.read(getContext(),id);
        Style st=dockPreview==null?cachedDockStyle:dockPreview;
        if(H>W){nav(c);return;}
        float step=W/st.count,m=st.iconSize==0?.78f:st.iconSize==2?1.2f:1;
        for(int i=0;i<st.count;i++){
            Slot slot=st.slots[i];
            float x=step*(i+.5f),size=Math.min(H*.35f,step*.53f)*m;
            int res=slot.icon==CarDockPreferences.AUTO_ICON?slot.destination.icon:Destination.values()[slot.icon].icon;
            Drawable custom=null;
            if(slot.destination==Destination.APP&&slot.icon==CarDockPreferences.AUTO_ICON){
                ComponentName id=ComponentName.unflattenFromString(slot.component);
                if(id!=null){
                    if(!dockAppIcons.containsKey(id)){
                        try{dockAppIcons.put(id,getContext().getPackageManager().getActivityIcon(id));}
                        catch(PackageManager.NameNotFoundException err){dockAppIcons.put(id,null);}
                    }
                    custom=dockAppIcons.get(id);
                }
            }
            if(custom==null)icon(c,res,x,H*.35f,size,a.ink);
            else{
                custom.setBounds((int)(x-size/2),(int)(H*.35f-size/2),(int)(x+size/2),(int)(H*.35f+size/2));
                custom.draw(c);
            }
            center(c,s(slot.destination.label),x,H*.71f,Math.min(H*.15f,step*.17f),a.ink,true,step*.94f);
            if(slot.destination==Destination.HOME){
                p.setColor(a.accent);c.drawRoundRect(x-step*.24f,H*.86f,x+step*.24f,H*.9f,2,2,p);
            }
            if(dockPreview==null)target(step*i,0,step,H,()->openDockSlot(slot));
        }
    }

    private void drawLineTheme(Canvas c) {
        switch(kind){
            case HEADER:{
                HeaderPreferences.Style st=HeaderPreferences.read(getContext(),id,landscape());
                HeaderStatus status=HeaderStatus.read(getContext());
                float unit=H*.42f;
                text(c,"AutoSmart",W*.04f,H*.64f,unit,LINE_INK,true,Paint.Align.LEFT,W*.29f);
                text(c,"LINE",W*.27f,H*.64f,H*.29f,LINE_MUTED,false,Paint.Align.LEFT,W*.2f);
                float offset=W*.82f;
                if(st.shows(HeaderPreferences.CLOCK))
                    text(c,DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()),
                            W*.97f,H*.65f,Math.min(H*.33f,W*.075f),LINE_INK,true,Paint.Align.RIGHT,W*.2f);
                if(st.shows(HeaderPreferences.BLUETOOTH)){
                    actionIcon(c,R.drawable.autosmart_header_bluetooth,offset,H*.49f,unit,
                            status.bluetooth==1?LINE_INK:LINE_MUTED,()->headerAction(HeaderActionActivity.BLUETOOTH));
                    offset-=H*.72f;
                }
                if(st.shows(HeaderPreferences.NETWORK))
                    actionIcon(c,status.network==HeaderStatus.MOBILE?R.drawable.autosmart_header_mobile:R.drawable.autosmart_header_wifi,
                            offset,H*.49f,unit,LINE_INK,()->headerAction(status.network==HeaderStatus.MOBILE?HeaderActionActivity.MOBILE:HeaderActionActivity.NETWORK));
                target(0,0,W*.46f,H,this::configureHeader);
                return;
            }
            case CLOCK:
                text(c,DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()),
                        W*.075f,H*.78f,Math.min(H*.72f,W*.25f),LINE_INK,false,Paint.Align.LEFT,W*.88f);
                return;
            case WEATHER:{
                float size=Math.min(H*.62f,W*.17f);
                icon(c,R.drawable.car_icon_cloud,W*.14f,H*.47f,size,LINE_INK);
                String value=data.temperature.isEmpty()?s(R.string.car_no_weather):data.temperature;
                if(!data.weather.isEmpty() && !data.temperature.isEmpty()) value+="  "+data.weather;
                text(c,value,W*.14f+size*.62f,H*.63f,Math.min(H*.43f,W*.089f),
                        LINE_MUTED,false,Paint.Align.LEFT,W*.83f-size*.62f);
                target(0,0,W,H,()->ask(s(R.string.car_choose_city),data.city,data::setCity));
                return;
            }
            case MEDIA:lineMedia(c);return;
            case NAVIGATION:lineUtilities(c);return;
            default:lineShortcut(c);return;
        }
    }
    private void lineMedia(Canvas c){
        panel(c,2,H*.09f,W-2,H*.91f,H*.41f,0xfff7fbff,0xffe1eaf7,false);
        float margin=W*.04f,sz=Math.min(H*.65f,W*.19f),cy=H*.5f;
        RectF art=new RectF(margin,cy-sz/2,margin+sz,cy+sz/2);
        panel(c,art.left,art.top,art.right,art.bottom,sz*.25f,0xffceddf6,0xff96abd9,false);
        if(data.artwork!=null){
            c.save();Path pth=new Path();pth.addRoundRect(art,sz*.25f,sz*.25f,Path.Direction.CW);
            c.clipPath(pth);c.drawBitmap(data.artwork,null,art,p);c.restore();
        }else icon(c,R.drawable.car_icon_music,art.centerX(),cy,sz*.43f,LINE_BLUE);
        float x=art.right+W*.027f;
        text(c,data.title.isEmpty()?s(R.string.car_music):data.title,x,H*.44f,
                Math.min(H*.225f,W*.076f),LINE_INK,true,Paint.Align.LEFT,W*.57f-x);
        text(c,data.artist.isEmpty()?s(R.string.car_no_media):data.artist,x,H*.67f,
                Math.min(H*.174f,W*.061f),LINE_MUTED,false,Paint.Align.LEFT,W*.57f-x);
        target(0,0,W*.58f,H,()->{
            if(data.title.isEmpty())open(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
            else launchMusic();
        });
        float key=Math.min(H*.245f,W*.073f);
        circle(c,W*.785f,cy,key*.99f,0xffdce7fa);
        actionIcon(c,R.drawable.car_icon_prev,W*.648f,cy,key,LINE_INK,()->data.media(KeyEvent.KEYCODE_MEDIA_PREVIOUS));
        actionIcon(c,data.playing?R.drawable.car_icon_pause:R.drawable.car_icon_play,W*.785f,cy,key,LINE_INK,()->data.media(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE));
        actionIcon(c,R.drawable.car_icon_next,W*.924f,cy,key,LINE_INK,()->data.media(KeyEvent.KEYCODE_MEDIA_NEXT));
    }
    private void lineUtilities(Canvas c){
        if(dockPreview==null&&cachedDockStyle==null)cachedDockStyle=CarDockPreferences.read(getContext(),id);
        Style style=dockPreview!=null?dockPreview:cachedDockStyle;
        float corner=Math.min(H,W)*.4f;
        panel(c,2,H*.14f,W-2,H*.86f,corner,0xffeff5ff,0xffe0eaf8,false);
        float step=W/style.count;
        float mult=style.iconSize==0?.78f:style.iconSize==2?1.2f:1f;
        for(int i=0;i<style.count;i++){
            Slot slot=style.slots[i];
            float x=step*i;
            float size=Math.min(H*.32f,step*.46f)*mult;
            float text=step-size-9;
            float center=x+step*.5f;
            float iconX=text>30?x+step*.23f:center;
            int res=slot.icon==CarDockPreferences.AUTO_ICON?slot.destination.icon:Destination.values()[slot.icon].icon;
            Drawable custom=null;
            if(slot.destination==Destination.APP&&slot.icon==CarDockPreferences.AUTO_ICON){
                ComponentName id=ComponentName.unflattenFromString(slot.component);
                if(id!=null){
                    if(!dockAppIcons.containsKey(id)){
                        try{dockAppIcons.put(id,getContext().getPackageManager().getActivityIcon(id));}
                        catch(PackageManager.NameNotFoundException e){dockAppIcons.put(id,null);}
                    }
                    custom=dockAppIcons.get(id);
                }
            }
            if(custom==null)icon(c,res,iconX,H*.51f,size,LINE_INK);
            else{
                custom.setBounds((int)(iconX-size/2),(int)(H*.51f-size/2),(int)(iconX+size/2),(int)(H*.51f+size/2));
                custom.draw(c);
            }
            if(text>30)text(c,s(slot.destination.label),iconX+size*.71f,H*.57f,
                    Math.min(H*.22f,step*.15f),LINE_INK,false,Paint.Align.LEFT,Math.max(0,step*.76f-size*.71f));
            if(dockPreview==null)target(x,0,step,H,()->openDockSlot(slot));
        }
    }
    private void lineShortcut(Canvas c){
        String label=s(kind.label);
        ComponentName assigned=ComponentName.unflattenFromString(CarWidgetRegistry.assignedApp(getContext(),id));
        Drawable appIcon=null;
        if(assigned!=null)try{
            ActivityInfo info=getContext().getPackageManager().getActivityInfo(assigned,0);
            label=info.loadLabel(getContext().getPackageManager()).toString();
            appIcon=info.loadIcon(getContext().getPackageManager());
        }catch(PackageManager.NameNotFoundException ignored){}
        if(kind==Kind.APPS&&W>H*1.35f){
            panel(c,2,H*.12f,W-2,H*.88f,H*.39f,0xff5d56ea,LINE_BLUE,false);
            icon(c,R.drawable.car_icon_apps,W*.22f,H*.5f,H*.37f,0xffffffff);
            text(c,label,W*.38f,H*.58f,Math.min(H*.295f,W*.16f),0xffffffff,true,Paint.Align.LEFT,W*.58f);
        }else{
            float cx=W*.5f,cy=H*.41f,rad=Math.min(H*.285f,W*.37f);
            boolean selected=kind==Kind.MUSIC;
            circle(c,cx,cy,rad,selected?LINE_BLUE:LINE_MIST);
            float size=rad*.96f;
            if(appIcon!=null){
                appIcon.setBounds((int)(cx-size/2),(int)(cy-size/2),(int)(cx+size/2),(int)(cy+size/2));
                appIcon.draw(c);
            }else icon(c,kind==Kind.MAPS?R.drawable.car_icon_pin:iconFor(kind),cx,cy,size,selected?0xffffffff:LINE_INK);
            center(c,label,cx,H*.84f,Math.min(H*.15f,W*.15f),selected?LINE_BLUE:LINE_INK,true,W*.95f);
        }
        target(0,0,W,H,()->{
            if(assigned!=null)open(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(assigned));
            else activate(kind);
        });
    }

    private void drawRaml(Canvas c) {
        if (CarWidgetRegistry.isShortcut(kind)) {
            shortcut(c);
            return;
        }
        float corner = Math.min(14, Math.min(W,H)*.18f);
        if (kind == Kind.NAVIGATION) {
            panel(c, 2, H*.11f, W-2, H*.89f, H*.39f, 0xf85a331f, 0xff361d14, false);
            nav(c);
            return;
        }
        if (kind != Kind.HEADER) panel(c, 2, 2, W-2, H-2, corner, CREAM, 0xfff0d3ab, false);
        switch (kind) {
            case HEADER: {
                HeaderPreferences.Style st=HeaderPreferences.read(getContext(),id,landscape());
                boolean right=rtl();
                float margin=Math.max(3,W*.042f), edge=right?W-margin:margin;
                Paint.Align align=right?Paint.Align.RIGHT:Paint.Align.LEFT;
                float logo=st.shows(HeaderPreferences.LOGO)?H*.44f:0;
                if(logo>0) icon(c,R.drawable.car_icon_car,edge+(right?-1:1)*logo*.55f,H*.48f,logo,TERRACOTTA);
                text(c,"AutoSmart",edge+(right?-1:1)*logo*1.45f,H*.48f,Math.min(H*.36f,W*.11f),
                        INK,true,align,W*.46f);
                text(c,s(R.string.car_theme_raml),edge+(right?-1:1)*logo*1.45f,H*.78f,
                        Math.min(H*.205f,W*.072f),TERRACOTTA,true,align,W*.42f);
                float opposite=right?margin:W-margin;
                if(st.shows(HeaderPreferences.SETTINGS)) actionIcon(c,R.drawable.ic_setting,
                        opposite+(right?1:-1)*H*.21f,H*.49f,H*.32f,TERRACOTTA,
                        ()->headerAction(HeaderActionActivity.LAUNCHER_SETTINGS));
                if(st.shows(HeaderPreferences.CLOCK)) text(c,DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()),
                        opposite+(right?1:-1)*H*.7f,H*.57f,Math.min(H*.23f,W*.061f),INK,true,
                        right?Paint.Align.LEFT:Paint.Align.RIGHT,W*.27f);
                target(right?W*.5f:0,0,W*.5f,H,this::configureHeader);
                break;
            }
            case CLOCK:
                clock(c, INK, SAND_MUTED);
                break;
            case WEATHER: {
                final boolean known=data.weatherCode>=0;
                int weatherIcon=known?(data.weatherCode==0?R.drawable.weather_01:R.drawable.weather_02):R.drawable.car_icon_cloud;
                float size=Math.min(H*.35f,W*.29f);
                if(known) artworkIcon(c,weatherIcon,W*.23f,H*.47f,size);
                else icon(c,weatherIcon,W*.23f,H*.44f,size,TERRACOTTA);
                text(c,data.temperature.isEmpty()?"—":data.temperature,W*.91f,H*.48f,
                        Math.min(H*.29f,W*.25f),INK,true,Paint.Align.RIGHT,W*.53f);
                center(c,data.city.isEmpty()?s(R.string.car_no_weather):data.city,W*.63f,H*.76f,
                        Math.min(H*.15f,W*.115f),SAND_MUTED,false,W*.66f);
                target(0,0,W,H,()->ask(s(R.string.car_choose_city),data.city,data::setCity));
                break;
            }
            case MEDIA:
                ramlMedia(c);
                break;
            default:
                shortcut(c);
                break;
        }
    }

    private void clock(Canvas c, int ink, int secondary) {
        center(c,DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()),W*.5f,H*.53f,
                Math.min(H*.34f,W*.27f),ink,true,W*.90f);
        center(c,android.text.format.DateFormat.format("EEE, d MMM",new Date()).toString(),W*.5f,H*.77f,
                Math.min(H*.17f,W*.103f),secondary,false,W*.90f);
    }

    private void ramlMedia(Canvas c) {
        boolean wide=W>H*2.4f;
        float art=Math.min(H*(wide?.66f:.38f),W*.28f),x=W*.065f,y=H*(wide?.15f:.12f);
        panel(c,x,y,x+art,y+art,7,0xffe6a172,TERRACOTTA,false);
        if(data.artwork!=null){
            c.save();Path bounds=new Path();
            RectF box=new RectF(x,y,x+art,y+art);bounds.addRoundRect(box,7,7,Path.Direction.CW);
            c.clipPath(bounds);c.drawBitmap(data.artwork,null,box,p);c.restore();
        } else icon(c,R.drawable.car_icon_music,x+art*.5f,y+art*.5f,art*.46f,CREAM);
        float tx=x+art+Math.min(8,W*.04f), textRight=W*(wide?.58f:.94f);
        text(c,data.title.isEmpty()?s(R.string.car_music):data.title,tx,H*(wide?.42f:.27f),
                Math.min(H*.22f,W*.115f),INK,true,Paint.Align.LEFT,Math.max(2,textRight-tx));
        text(c,data.artist.isEmpty()?s(R.string.car_no_media):data.artist,tx,H*(wide?.68f:.47f),
                Math.min(H*.16f,W*.093f),SAND_MUTED,false,Paint.Align.LEFT,Math.max(2,textRight-tx));
        target(0,0,wide?W*.59f:W,wide?H:H*.53f,()->{
            if(data.title.isEmpty())open(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
            else launchMusic();
        });
        float cy=H*(wide?.49f:.74f), playX=W*(wide?.79f:.5f);
        float gap=W*(wide?.125f:.24f), size=Math.min(H*.245f,gap*.55f);
        actionIcon(c,R.drawable.car_icon_prev,playX-gap,cy,size,INK,()->data.media(KeyEvent.KEYCODE_MEDIA_PREVIOUS));
        circle(c,playX,cy,size*.88f,TERRACOTTA);
        actionIcon(c,data.playing?R.drawable.car_icon_pause:R.drawable.car_icon_play,playX,cy,size,CREAM,
                ()->data.media(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE));
        actionIcon(c,R.drawable.car_icon_next,playX+gap,cy,size,INK,()->data.media(KeyEvent.KEYCODE_MEDIA_NEXT));
    }

    private void rim(Canvas c, RectF box, float r){
        int hot=kind==Kind.MAP?0xff32d6ff:kind==Kind.MEDIA?0xffba6bbb:0xff49a7dc;
        int cool=kind==Kind.HEADER?0x77305b7a:0xff21405b;
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(kind==Kind.MAP?2.5f:1.7f);
        p.setColor(kind==Kind.MAP?0x553da9ff:0x33236297);c.drawRoundRect(box,r,r,p);
        p.setStrokeWidth(kind==Kind.MAP?.60f:.47f);
        p.setShader(new LinearGradient(box.left,box.top,box.right,box.bottom,
                new int[]{hot,cool,hot,cool},new float[]{0,.34f,.72f,1},Shader.TileMode.CLAMP));
        c.drawRoundRect(box,r,r,p);p.setShader(null);p.setStyle(Paint.Style.FILL);
    }
    private void panel(Canvas c,float l,float t,float r,float b,float radius,int a,int z,boolean edge){
        if(r<=l||b<=t)return;
        RectF box=new RectF(l,t,r,b);p.setStyle(Paint.Style.FILL);
        p.setShader(new LinearGradient(l,t,r,b,a,z,Shader.TileMode.CLAMP));c.drawRoundRect(box,radius,radius,p);p.setShader(null);
        if(edge){p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2.5f);p.setColor(0x2525bafa);c.drawRoundRect(box,radius,radius,p);
            p.setStrokeWidth(.70f);p.setColor(0xff34769e);c.drawRoundRect(box,radius,radius,p);p.setStyle(Paint.Style.FILL);}
    }
    private void text(Canvas c,String value,float x,float baseline,float size,int color,boolean bold,Paint.Align align,float limit){
        if(value==null||limit<=0)return;p.setTypeface(containsArabic(value)?(bold?arabicBold:arabic):(bold?CarWidgetSurface.bold:regular));p.setTextSize(Math.max(2,size));p.setTextAlign(align);p.setColor(color);
        String display=value;if(p.measureText(display)>limit){display=android.text.TextUtils.ellipsize(display,new android.text.TextPaint(p),limit,android.text.TextUtils.TruncateAt.END).toString();}
        c.drawText(display,x,baseline,p);
    }
    private static boolean containsArabic(String value) {
        for (int i=0;i<value.length();i++) {
            char c=value.charAt(i);
            if ((c>=0x0600&&c<=0x08ff)||(c>=0xfb50&&c<=0xfdff)||(c>=0xfe70&&c<=0xfeff)) return true;
        }
        return false;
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
        float brand=Math.min(W*.48f, H*4.7f),right=Math.min(W*.23f,H*1.9f),logo=H*.59f;
        float x=H*.60f;
        if(st.shows(HeaderPreferences.LOGO)){
            circle(c,x,H*.5f,logo*.60f,0xff16395a);circle(c,x,H*.5f,logo*.51f,0xff0a1a2c);icon(c,R.drawable.car_icon_car,x,H*.5f,logo*.75f,accent);x+=logo*.97f;
        }else x=6;
        text(c,"AutoSmart",x,H*.50f,Math.min(H*.39f,(brand-x)/5.5f),WHITE,true,Paint.Align.LEFT,brand-x);
        label(c,"Car Edition",x,H*.79f,H*.22f,brand-x);
        target(0,0,brand,H,this::configureHeader);
        float gear=st.shows(HeaderPreferences.SETTINGS)?H*.66f:0;
        float clockRight=W-gear-W*(landscape()?.036f:.041f);
        if(st.shows(HeaderPreferences.CLOCK))text(c,DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()),clockRight,H*.46f,H*.28f,WHITE,true,Paint.Align.RIGHT,right);
        if(st.shows(HeaderPreferences.DATE))text(c,android.text.format.DateFormat.format("EEE, d MMM",new Date()).toString(),clockRight,H*.70f,H*.16f,MUTED,false,Paint.Align.RIGHT,right);
        if(gear>0)actionIcon(c,R.drawable.ic_setting,W-gear*.48f,H*.5f,H*.33f,WHITE,()->headerAction(HeaderActionActivity.LAUNCHER_SETTINGS));
        ArrayList<Integer> list=new ArrayList<>();if(st.shows(HeaderPreferences.NETWORK))list.add(0);if(st.shows(HeaderPreferences.BLUETOOTH))list.add(1);if(st.shows(HeaderPreferences.GPS))list.add(2);list.add(3);
        float end=clockRight-(st.shows(HeaderPreferences.CLOCK)||st.shows(HeaderPreferences.DATE)?right:0)-3;
        float start=Math.max(brand+2,end-H*3.05f);
        if(end>start+8){
            panel(c,start,H*.04f,end,H*.96f,H*.45f,0x80213750,0x22060c15,false);
            float gap=(end-start)/list.size();
            for(int i=0;i<list.size();i++){float cx=start+gap*(i+.5f),size=Math.min(H*.36f,gap*.57f);
                switch(list.get(i)){
                    case 0:actionIcon(c,status.network==HeaderStatus.MOBILE?R.drawable.autosmart_header_mobile:R.drawable.autosmart_header_wifi,cx,H*.5f,size,status.network>0?WHITE:MUTED,()->headerAction(status.network==HeaderStatus.MOBILE?HeaderActionActivity.MOBILE:HeaderActionActivity.NETWORK));break;
                    case 1:actionIcon(c,R.drawable.autosmart_header_bluetooth,cx,H*.5f,size,status.bluetooth==1?WHITE:MUTED,()->headerAction(HeaderActionActivity.BLUETOOTH));break;
                    case 2:actionIcon(c,R.drawable.car_icon_pin,cx,H*.5f,size,status.gps==1?WHITE:MUTED,()->headerAction(HeaderActionActivity.GPS));break;
                    default:actionIcon(c,R.drawable.car_icon_car,cx,H*.5f,size,accent,this::configureHeader);
                }
            }
        }
    }
    private void speed(Canvas c){
        boolean hero=!landscape()&&W>H*1.20f;
        float cx=W*.5f,cy=H*(hero?.64f:.50f),r=hero?Math.min(W*.30f,H*.59f):Math.min(W*.445f,H*.445f);
        RectF arc=new RectF(cx-r,cy-r,cx+r,cy+r);
        p.setStyle(Paint.Style.STROKE);p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeWidth(r*.11f);p.setColor(0x322c70ff);c.drawArc(arc,162,216,false,p);
        p.setStrokeWidth(r*.052f);
        p.setShader(new LinearGradient(arc.left,arc.top,arc.right,arc.bottom,
                new int[]{0xff22e1ff,0xff176bff,0xff9c7dff,0x118357ff},
                new float[]{0,.43f,.76f,1},Shader.TileMode.CLAMP));
        c.drawArc(arc,162,216,false,p);p.setShader(null);
        for(int i=0;i<=22;i++){
            double a=Math.toRadians(162+216*i/22.0);float ca=(float)Math.cos(a),sa=(float)Math.sin(a);
            boolean major=i%2==0;float q=r*(major?.87f:.93f);
            p.setColor(major?0xffdaebff:0xff607b9f);p.setStrokeWidth(major?r*.011f:r*.006f);
            c.drawLine(cx+ca*q,cy+sa*q,cx+ca*r*.98f,cy+sa*r*.98f,p);
            if(major&&i>0){p.setStyle(Paint.Style.FILL);
                center(c,Integer.toString(i*10),cx+ca*r*.75f,cy+sa*r*.75f+r*.038f,r*.106f,WHITE,false,r*.29f);
                p.setStyle(Paint.Style.STROKE);}
        }
        p.setStyle(Paint.Style.FILL);p.setStrokeCap(Paint.Cap.BUTT);
        boolean hasSpeed=data.validLocation()&&data.location.hasSpeed();
        int speed=hasSpeed?Math.max(0,Math.round(data.location.getSpeed()*3.6f)):0;
        if(hasSpeed){double a=Math.toRadians(162+216*Math.min(220,speed)/220.0);
            circle(c,cx+(float)Math.cos(a)*r,cy+(float)Math.sin(a)*r,r*.035f,WHITE);}
        center(c,hasSpeed?Integer.toString(speed):"—",cx,cy-H*(hero?.20f:.06f),r*.38f,WHITE,true,r*1.15f);
        center(c,"km/h",cx,cy+H*(hero?-.13f:.012f),Math.min(r*.12f,H*.066f),WHITE,false,W*.35f);
        p.setShader(new RadialGradient(cx,H*.76f,Math.max(1,W*.53f),0xa12d77c1,0x00152e4b,Shader.TileMode.CLAMP));
        c.drawOval(new RectF(2,H*.60f,W-2,H*.93f),p);p.setShader(null);
        p.setShader(new LinearGradient(0,H*.75f,W,H*.82f,
                new int[]{0x0022a5ff,0x784acaff,0x784acaff,0x0022a5ff},
                new float[]{0,.27f,.73f,1},Shader.TileMode.CLAMP));
        p.setStrokeWidth(.36f);c.drawLine(W*.06f,H*.87f,W*.47f,H*.744f,p);
        c.drawLine(W*.94f,H*.87f,W*.53f,H*.744f,p);p.setShader(null);
        if(car!=null){
            float w=hero?Math.min(W*.65f,H*1.22f):Math.min(W*.85f,H*1.12f);
            float h=w*car.getHeight()/car.getWidth(),maxHeight=H*(hero?.45f:.35f);
            if(h>maxHeight){h=maxHeight;w=h*car.getWidth()/car.getHeight();}
            float bottom=H*(hero?.865f:.873f);
            c.drawBitmap(car,null,new RectF(cx-w/2,bottom-h,cx+w/2,bottom),p);
        }
        float left=W*(hero?.15f:.055f),right=W-left,bandWidth=right-left;
        panel(c,left,H*.877f,right,H*.984f,H*.052f,0xff050b14,0xff081725,hero);
        float f=Math.min(bandWidth*.052f,H*(hero?.056f:.044f));
        label(c,s(R.string.car_trip),left+bandWidth*.14f,H*.949f,f,bandWidth*.19f);
        text(c,String.format(Locale.US,"%.1f km",data.tripKm),left+bandWidth*.34f,H*.949f,f,WHITE,true,Paint.Align.LEFT,bandWidth*.26f);
        label(c,s(R.string.car_odo),left+bandWidth*.65f,H*.949f,f,bandWidth*.18f);
        text(c,"—",left+bandWidth*.9f,H*.949f,f,WHITE,true,Paint.Align.RIGHT,bandWidth*.15f);
        if(!hasSpeed)target(0,0,W,H,()->data.requestLocation(launcher));
    }
    private void map(Canvas c){
        boolean portraitCard=!landscape()&&W>=H*1.45f;
        CarReferenceGeometry.MapSpec spec=CarReferenceGeometry.map(portraitCard);
        mapArea=new RectF(1.5f,1.5f,W-1.5f,H-1.5f);
        int loaded=map.draw(c,mapArea,data,Math.max(.5f,Math.min(2f,getResources().getDisplayMetrics().density/scale)));
        float sy=H*spec.searchTop,bh=H*spec.searchHeight;
        panel(c,W*.05f,sy,W*.95f,sy+bh,bh*.50f,0xeb14263d,0xf1081425,true);
        icon(c,R.drawable.car_icon_search,W*.13f,sy+bh/2,bh*.54f,WHITE);
        float right=W*.72f;
        text(c,data.destination.isEmpty()?s(R.string.car_where):data.destination,
                rtl()?right:W*.22f,sy+bh*.69f,bh*.44f,WHITE,false,rtl()?Paint.Align.RIGHT:Paint.Align.LEFT,W*.47f);
        circle(c,W*.865f,sy+bh/2,bh*.44f,0xff153d65);
        target(W*.05f,sy,W*.90f,bh,this::search);
        actionIcon(c,R.drawable.car_icon_mic,W*.865f,sy+bh/2,bh*.52f,WHITE,this::search);
        float b=Math.min(W*.17f,H*spec.controlDiameter),x=W*spec.controlX;
        mapButton(c,R.drawable.car_icon_compass,x,H*spec.controlY(0),b,()->{map.follow=true;invalidate();});
        mapButton(c,R.drawable.car_icon_add,x,H*spec.controlY(1),b,()->zoomBy(1));
        if(spec.showMinus)mapButton(c,R.drawable.car_icon_minus,x,H*spec.controlY(2),b,()->zoomBy(-1));
        mapButton(c,R.drawable.car_icon_locate,x,H*spec.controlY(spec.showMinus?3:2),b,()->{
            map.follow=true;if(!data.validLocation())data.requestLocation(launcher);invalidate();
        });
        if(!data.route.isEmpty()){float rightEdge=Math.min(W*.5f,55);panel(c,4,H-18,rightEdge,H-8,4,0xff162c45,0xff0b1729,true);
            center(c,s(R.string.car_end_route),(rightEdge+4)/2,H-10.8f,4.8f,WHITE,true,rightEdge-6);
            target(4,H-19,rightEdge-4,12,data::clearRoute);}
        if(!data.routeStatus.isEmpty())center(c,data.routeStatus,W*.43f,H*.77f,5.6f,WHITE,true,W*.65f);
        if(loaded==0)center(c,s(R.string.car_map_loading),W*.45f,H*.54f,6,WHITE,true,W*.67f);
        if(!data.validLocation())label(c,s(R.string.car_location),W*.065f,sy+bh+8,4.6f,W*.64f);
        panel(c,3,H-6.7f,Math.min(W-3,61),H-1.6f,1,0xaa040b14,0xaa040b14,false);
        text(c,s(R.string.car_map_attribution),5,H-3.1f,3.5f,MUTED,false,Paint.Align.LEFT,Math.min(W-10,55));
    }
    private void zoomBy(int change){map.zoom=Math.max(3,Math.min(18,map.zoom+change));invalidate();}
    private void mapButton(Canvas c,int res,float x,float y,float b,Runnable r){
        panel(c,x-b/2,y-b/2,x+b/2,y+b/2,b/2,0xf014273d,0xf0081527,true);
        if(res==R.drawable.car_icon_compass){
            Path arrow=new Path();arrow.moveTo(x,y-b*.28f);arrow.lineTo(x+b*.12f,y+b*.03f);
            arrow.lineTo(x,y-b*.015f);arrow.lineTo(x-b*.12f,y+b*.03f);arrow.close();p.setColor(0xfffa4161);c.drawPath(arrow,p);
            arrow.reset();arrow.moveTo(x,y+b*.27f);arrow.lineTo(x+b*.12f,y+b*.03f);
            arrow.lineTo(x,y-b*.015f);arrow.lineTo(x-b*.12f,y+b*.03f);arrow.close();p.setColor(WHITE);c.drawPath(arrow,p);
            target(x-b/2,y-b/2,b,b,r);
        }else{
            icon(c,res,x,y,b*.52f,WHITE);target(x-b/2,y-b/2,b,b,r);
        }
    }
    private void media(Canvas c){
        float art=CarReferenceGeometry.mediaArtwork(W,H),x=W*.076f,y=H*.102f;
        panel(c,x,y,x+art,y+art,6,0xff9542a4,0xff0b3979,true);
        c.save();
        Path artClip=new Path();artClip.addRoundRect(new RectF(x+1,y+1,x+art-1,y+art-1),5,5,Path.Direction.CW);c.clipPath(artClip);
        if(data.artwork!=null)c.drawBitmap(data.artwork,null,new RectF(x+1,y+1,x+art-1,y+art-1),p);
        else{
            p.setShader(new LinearGradient(x,y,x+art,y+art,
                    new int[]{0xffef819b,0xff5754de,0xff091639},new float[]{0,.48f,1},Shader.TileMode.CLAMP));
            c.drawRect(x,y,x+art,y+art,p);p.setShader(null);
            float[] bars={.08f,.12f,.18f,.11f,.34f,.20f,.48f,.34f,.62f,.26f,.44f,.29f,.18f,.25f,.10f,.07f};
            for(int i=0;i<bars.length;i++){
                float bx=x+art*(.14f+.72f*i/(bars.length-1)),h=art*bars[i]*.5f,mid=y+art*.52f;
                p.setColor(i%3==0?0xffaff0ff:0xff2dbeff);p.setStrokeWidth(art*.016f);c.drawLine(bx,mid-h,bx,mid+h,p);
            }
        }
        c.restore();
        float tx=W*.815f;
        icon(c,R.drawable.car_icon_music,W*.911f,H*.157f,H*.115f,WHITE);
        text(c,data.title.isEmpty()?s(R.string.car_music):data.title,tx,H*.25f,Math.min(H*.115f,W*.076f),WHITE,true,Paint.Align.RIGHT,tx-x-art-5);
        text(c,data.artist.isEmpty()?s(R.string.car_no_media):data.artist,tx,H*.41f,Math.min(H*.095f,W*.06f),MUTED,false,Paint.Align.RIGHT,tx-x-art-5);
        target(0,0,W,H*.53f,()->{if(data.title.isEmpty())open(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));else launchMusic();});
        float cy=H*.749f,sz=CarReferenceGeometry.mediaPlayDiameter(W,H)/1.52f;
        actionIcon(c,R.drawable.car_icon_prev,W*.25f,cy,sz*.82f,WHITE,()->data.media(KeyEvent.KEYCODE_MEDIA_PREVIOUS));
        panel(c,W*.5f-sz*.76f,cy-sz*.76f,W*.5f+sz*.76f,cy+sz*.76f,sz*.76f,
                0xff154877,0xff0a233f,true);actionIcon(c,data.playing?R.drawable.car_icon_pause:R.drawable.car_icon_play,W*.5f,cy,sz,WHITE,()->data.media(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE));
        actionIcon(c,R.drawable.car_icon_next,W*.75f,cy,sz*.82f,WHITE,()->data.media(KeyEvent.KEYCODE_MEDIA_NEXT));
        if(data.progress>=0){
            p.setColor(0xff36566d);c.drawRoundRect(new RectF(W*.15f,H*.94f,W*.85f,H*.955f),1,1,p);
            p.setColor(CYAN);c.drawRoundRect(new RectF(W*.15f,H*.94f,W*(.15f+.70f*data.progress),H*.955f),1,1,p);
        }
    }
    private void weather(Canvas c){
        float size=CarReferenceGeometry.weatherIcon(W,H),x=W*.267f,y=H*.36f;
        int image=data.weatherCode<0?R.drawable.car_icon_cloud:data.weatherCode==0?R.drawable.weather_01:data.weatherCode<=3?R.drawable.weather_02:data.weatherCode<=48?R.drawable.weather_50:data.weatherCode<=67?R.drawable.weather_10:data.weatherCode<=77?R.drawable.weather_13:R.drawable.weather_11;
        Drawable d=icons.get(image);if(d==null){d=getResources().getDrawable(image,getContext().getTheme()).mutate();icons.put(image,d);}
        d.setBounds((int)(x-size/2),(int)(y-size/2),(int)(x+size/2),(int)(y+size/2));d.draw(c);
        float tx=W*.92f;
        text(c,data.temperature.isEmpty()?"—":data.temperature,tx,H*.36f,Math.min(H*.25f,W*.19f),WHITE,true,Paint.Align.RIGHT,W*.52f);
        text(c,data.city.isEmpty()?s(R.string.car_no_weather):data.city,tx,H*.60f,Math.min(H*.13f,W*.075f),MUTED,false,Paint.Align.RIGHT,W*.53f);
        text(c,data.weatherError?s(R.string.car_weather_unavailable):data.weather,W*.17f,H*.81f,
                Math.min(H*.13f,W*.073f),WHITE,true,Paint.Align.LEFT,W*.84f);
        target(0,0,W,H,()->ask(s(R.string.car_choose_city),data.city,data::setCity));
    }
    private int iconFor(Kind k){switch(k){
        case PODCASTS:return R.drawable.car_icon_podcasts;case FILES:return R.drawable.car_icon_sidea_files;case MESSAGES:return R.drawable.car_icon_pulse_messages;case CAMERA:return R.drawable.car_icon_raml_camera;case RADIO:return R.drawable.car_icon_raml_radio;case APPS:return R.drawable.car_icon_apps;case MAPS:return R.drawable.car_icon_nav;case MUSIC:return R.drawable.car_icon_music;case PHONE:return R.drawable.car_icon_phone;case VIDEO:return R.drawable.car_icon_youtube;case SETTINGS:return R.drawable.ic_setting;case ADD:case APP_SHORTCUT:return R.drawable.car_icon_add;default:return R.drawable.car_icon_car;}}
    private int colorFor(Kind k){switch(k){case MUSIC:return 0xffbd88ff;case PHONE:return 0xff52dd93;case VIDEO:return 0xffff6177;case SETTINGS:return 0xffa5bacc;default:return CYAN;}}
    private void artworkIcon(Canvas c,int res,float x,float y,float size){
        Drawable d=icons.get(res);if(d==null){d=getResources().getDrawable(res,getContext().getTheme()).mutate();icons.put(res,d);}
        d.setBounds(Math.round(x-size/2),Math.round(y-size/2),Math.round(x+size/2),Math.round(y+size/2));d.draw(c);
    }
    private void shortcut(Canvas c){
        String assigned=CarWidgetRegistry.assignedApp(getContext(),id);ComponentName component=ComponentName.unflattenFromString(assigned);Drawable appIcon=null;String title=s(kind.label);
        if(kind==Kind.APP_SHORTCUT&&component==null) title=s(R.string.car_choose_app);
        if(component!=null)try{ActivityInfo a=getContext().getPackageManager().getActivityInfo(component,0);appIcon=a.loadIcon(getContext().getPackageManager());title=a.loadLabel(getContext().getPackageManager()).toString();}catch(PackageManager.NameNotFoundException ignored){}
        boolean raml=ch.deletescape.lawnchair.CarEditionLayout.isRaml(getContext());
        float sz=Math.min(H*.52f,W*.39f),cx=W*.5f,cy=H*.40f;int color=colorFor(kind);
        if (raml && appIcon==null) {
            int key;
            switch(kind){
                case MUSIC:key=0xffcc255f;break;
                case PHONE:key=0xff13776a;break;
                case RADIO:key=0xff725092;break;
                case CAMERA:key=0xff41546a;break;
                case SETTINGS:key=0xff595c62;break;
                case VIDEO:case MAPS:key=CREAM;break;
                default:key=TERRACOTTA;break;
            }
            float k=sz*.66f;
            panel(c,cx-k,cy-k,cx+k,cy+k,k*.28f,key,key,false);
            color=CREAM;
        }
        if(appIcon!=null){appIcon.setBounds((int)(cx-sz/2),(int)(cy-sz/2),(int)(cx+sz/2),(int)(cy+sz/2));appIcon.draw(c);}else if(kind==Kind.MAPS||kind==Kind.VIDEO){
            artworkIcon(c,kind==Kind.MAPS?R.drawable.car_icon_map_color:R.drawable.car_icon_youtube_color,cx,cy,sz);
        }else icon(c,iconFor(kind),cx,cy,sz,color);
        if(raml) {
            float chip=Math.min(W*.94f,title.length()*Math.min(H*.145f,W*.115f)*.55f+12);
            panel(c,cx-chip/2,H*.72f,cx+chip/2,H*.94f,7,0xeafbe8ce,0xf7f5d8b2,false);
        }
        center(c,title,cx,H*.87f,Math.min(H*.15f,W*.12f),raml?INK:WHITE,true,W*.90f);
        final ComponentName app=component;target(0,0,W,H,()->{if(app!=null)open(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(app));else activate(kind);});
    }
    /** Reference blue rail: dark glass frame with cyan edge reflections, not a card grid. */
    private void dockRim(Canvas c){
        float l=panelBounds.left,t=panelBounds.top,r=panelBounds.right,b=panelBounds.bottom;
        boolean vertical=H>W;
        p.setStyle(Paint.Style.STROKE);p.setColor(0xff153458);p.setStrokeWidth(1.10f);
        c.drawRoundRect(panelBounds,radius,radius,p);
        p.setStrokeWidth(.48f);
        p.setShader(new LinearGradient(l,t,vertical?l:r,vertical?b:t,
                new int[]{0xff173f66,0xff0f2b49,0xff36d5ff,0xff237db7,0xff0f2846},
                new float[]{0,.24f,.46f,.56f,1},Shader.TileMode.CLAMP));
        c.drawRoundRect(panelBounds,radius,radius,p);
        p.setShader(null);p.setStyle(Paint.Style.FILL);
    }
    private void nav(Canvas c){
        if(dockPreview==null&&cachedDockStyle==null)cachedDockStyle=CarDockPreferences.read(getContext(),id);
        Style style=dockPreview!=null?dockPreview:cachedDockStyle;
        boolean warm=ch.deletescape.lawnchair.CarEditionLayout.isRaml(getContext());
        boolean vertical=H>W;float nativeMargin=vertical?H*.018f:W*.022f;
        float step=((vertical?H:W)-2*nativeMargin)/style.count;
        float multiplier=style.iconSize==0?.78f:style.iconSize==2?1.20f:1f;
        for(int i=0;i<style.count;i++){
            final Slot slot=style.slots[i];
            float x=vertical?W/2:nativeMargin+step*(i+.5f);
            float y=vertical?nativeMargin+step*(i+.5f):H*.48f;
            float sz=Math.min(Math.min(W,H)*(vertical?.51f:.36f)*multiplier,step*.67f);
            boolean selected=slot.destination==Destination.HOME;
            if(selected&&!warm){
                float a=Math.min(sz*.84f,step*.45f);
                RectF box=new RectF(x-a,y-a,x+a,y+a);
                p.setShader(new RadialGradient(x,y,a*1.65f,0x8a1279ff,0x001070ff,Shader.TileMode.CLAMP));
                c.drawCircle(x,y,a*1.65f,p);p.setShader(null);
                panel(c,box.left,box.top,box.right,box.bottom,a*.37f,0xff063354,0xff054e99,false);
                p.setColor(0xff20b6ff);p.setStrokeWidth(.74f);p.setStyle(Paint.Style.STROKE);
                c.drawRoundRect(box,a*.37f,a*.37f,p);p.setStyle(Paint.Style.FILL);
            }
            if(i>0){p.setColor(warm?0x42f7d4ad:0x203b88af);p.setStrokeWidth(.5f);
                if(vertical)c.drawLine(W*.31f,nativeMargin+step*i,W*.69f,nativeMargin+step*i,p);
                else c.drawLine(nativeMargin+step*i,H*.32f,nativeMargin+step*i,H*.64f,p);}
            boolean drawn=false;
            if(slot.icon==CarDockPreferences.AUTO_ICON&&slot.destination==Destination.APP){
                ComponentName app=ComponentName.unflattenFromString(slot.component);
                if(app!=null){
                    if(!dockAppIcons.containsKey(app)){
                        Drawable loaded=null;
                        try{loaded=getContext().getPackageManager().getActivityIcon(app);}
                        catch(PackageManager.NameNotFoundException ignored){}
                        dockAppIcons.put(app,loaded);
                    }
                    Drawable d=dockAppIcons.get(app);
                    if(d!=null){
                        int half=Math.round(sz/2);
                        d.setBounds(Math.round(x)-half,Math.round(y)-half,Math.round(x)+half,Math.round(y)+half);
                        d.draw(c);drawn=true;
                    }
                }
            }
            if(!drawn)icon(c,slot.icon==CarDockPreferences.AUTO_ICON?slot.destination.icon:Destination.values()[slot.icon].icon,
                    x,y,sz,warm?CREAM:selected?0xffd4f5ff:WHITE);
            if(dockPreview==null)target(vertical?0:nativeMargin+step*i,vertical?nativeMargin+step*i:0,vertical?W:step,vertical?step:H,()->openDockSlot(slot));
        }
    }
    private void openDockSlot(Slot slot){
        switch(slot.destination){
            case HOME:case CAR:launcher.goToCarHome();break;
            case APPS:activate(Kind.APPS);break;
            case MUSIC:activate(Kind.MUSIC);break;
            case MAPS:activate(Kind.MAPS);break;
            case PHONE:activate(Kind.PHONE);break;
            case SETTINGS:activate(Kind.SETTINGS);break;
            case BLUETOOTH:headerAction(HeaderActionActivity.BLUETOOTH);break;
            case WIFI:headerAction(HeaderActionActivity.NETWORK);break;
            case VIDEO:activate(Kind.VIDEO);break;
            case APP:
                ComponentName app=ComponentName.unflattenFromString(slot.component);
                if(app!=null)open(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(app));
                else CarDockEditor.show(this,id);
                break;
        }
    }
    private void activate(Kind k){
        switch(k){
            case APPS:launcher.showAppsView(true,false);break;
            case MAPS:
                String theme=ch.deletescape.lawnchair.CarEditionLayout.activeTheme(getContext());
                if(!ch.deletescape.lawnchair.CarEditionLayout.BLUE.equals(theme)
                        &&!ch.deletescape.lawnchair.CarEditionLayout.GOLD_ROAD.equals(theme))
                    open(new Intent(Intent.ACTION_VIEW,Uri.parse("geo:0,0")));
                else search();
                break;
            case RADIO:case PODCASTS:chooseApp();break;
            case FILES:
                try{launcher.startActivity(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN,"android.intent.category.APP_FILES"));}
                catch(android.content.ActivityNotFoundException | SecurityException missing){chooseApp();}
                break;
            case MESSAGES:
                try{launcher.startActivity(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN,Intent.CATEGORY_APP_MESSAGING));}
                catch(android.content.ActivityNotFoundException | SecurityException missing){chooseApp();}
                break;
            case CAMERA:
                try {launcher.startActivity(new Intent(android.provider.MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA));}
                catch(android.content.ActivityNotFoundException | SecurityException missing){chooseApp();}
                break;
            case MUSIC:launchMusic();break;
            case PHONE:open(new Intent(Intent.ACTION_DIAL));break;
            case VIDEO:open(new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.youtube.com/")).setPackage("com.google.android.youtube"),new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.youtube.com/")));break;
            case SETTINGS:headerAction(HeaderActionActivity.LAUNCHER_SETTINGS);break;
            case ADD:new AlertDialog.Builder(launcher).setItems(new String[]{s(R.string.car_add_widget),
                    s(R.string.car_dock_configure),s(R.string.car_card_configure)},(d,i)->{
                    if(i==0)launcher.showCarWidgetPicker();else launcher.editCarShortcutWidget(i==1);
                }).show();break;
            case APP_SHORTCUT:chooseApp();break;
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
        pickInstalledApp(component->{
            CarWidgetRegistry.assignApp(getContext(),id,component.flattenToString());invalidate();
        });
    }
    interface AppChoice{void accept(ComponentName component);}
    void pickInstalledApp(AppChoice choice){
        PackageManager pm=getContext().getPackageManager();
        List<ResolveInfo> apps=pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),0);
        Collections.sort(apps,new ResolveInfo.DisplayNameComparator(pm));String[] names=new String[apps.size()];
        for(int i=0;i<names.length;i++)names[i]=apps.get(i).loadLabel(pm).toString();
        new AlertDialog.Builder(launcher).setTitle(R.string.car_choose_app).setItems(names,(d,i)->{
            ActivityInfo a=apps.get(i).activityInfo;choice.accept(new ComponentName(a.packageName,a.name));
        }).setNegativeButton(android.R.string.cancel,null).show();
    }
    @Override public boolean onTouchEvent(android.view.MotionEvent e){
        if(scale<=0f||dockPreview!=null)return false;
        float x=e.getX()/scale,y=e.getY()/scale;
        switch(e.getActionMasked()){
            case MotionEvent.ACTION_DOWN:downX=lastX=x;downY=lastY=y;moved=false;pinching=false;return true;
            case MotionEvent.ACTION_POINTER_DOWN:
                if(map!=null&&e.getPointerCount()==2&&mapArea!=null&&mapArea.contains(downX,downY)){
                    pinchStart=span(e);pinching=true;moved=true;
                    ((View)getParent()).cancelLongPress();
                    getParent().requestDisallowInterceptTouchEvent(true);
                }
                return true;
            case MotionEvent.ACTION_POINTER_UP:
                if(pinching){
                    pinching=false;
                    int left=e.getActionIndex()==0?1:0;
                    lastX=e.getX(left)/scale;lastY=e.getY(left)/scale;
                }
                return true;
            case MotionEvent.ACTION_MOVE:
                if(pinching&&e.getPointerCount()>=2){
                    float d=span(e);
                    if(pinchStart>0&&d>pinchStart*1.32f){zoomBy(1);pinchStart=d;}
                    else if(d>0&&d<pinchStart*.76f){zoomBy(-1);pinchStart=d;}
                    return true;
                }
                if(Math.hypot(x-downX,y-downY)*scale>ViewConfiguration.get(getContext()).getScaledTouchSlop())moved=true;
                if(moved&&map!=null&&mapArea!=null&&mapArea.contains(downX,downY)){
                    ((View)getParent()).cancelLongPress();getParent().requestDisallowInterceptTouchEvent(true);map.pan(lastX,lastY,x,y,Math.max(.5f,Math.min(2f,getResources().getDisplayMetrics().density/scale)));invalidate();}
                lastX=x;lastY=y;return true;
            case MotionEvent.ACTION_UP:
                if(!moved){performClick();for(int i=targets.size()-1;i>=0;i--){Target t=targets.get(i);if(t.rect.contains(x,y)){t.action.run();break;}}}
                return true;
            case MotionEvent.ACTION_CANCEL:moved=true;return true;
            default:return true;
        }
    }
    private static float span(MotionEvent e){
        return (float)Math.hypot(e.getX(1)-e.getX(0),e.getY(1)-e.getY(0));
    }
    @Override public boolean performClick(){super.performClick();return true;}
}
