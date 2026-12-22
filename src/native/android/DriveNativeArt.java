package com.altabloh.app;

import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.Map;

/** Native artwork adapter. Uses the existing bundled Studio wallpapers, never a network request. */
final class DriveNativeArt {
    private final Context context;
    private final LinkedHashMap<String,Bitmap> images=new LinkedHashMap<>(4,.75f,true){
        @Override protected boolean removeEldestEntry(Map.Entry<String,Bitmap> oldest){return size()>3;}
    };
    DriveNativeArt(Context context){this.context=context;}
    private static Typeface uiFont;
    static Typeface typeface(String choice){
        if("serif".equals(choice))return Typeface.SERIF;
        if("mono".equals(choice))return Typeface.MONOSPACE;
        if("system".equals(choice))return Typeface.DEFAULT;
        if(uiFont==null){
            for(String path:new String[]{"/system/fonts/Roboto-Regular.ttf","/system/fonts/RobotoStatic-Regular.ttf","/system/fonts/RobotoFlex-Regular.ttf"}){
                try{uiFont=Typeface.createFromFile(path);break;}catch(RuntimeException ignored){}
            }
            if(uiFont==null)uiFont=Typeface.create("sans-serif",Typeface.NORMAL);
        }return uiFont;
    }
    private static int mix(int a,int b,float weight){return Color.rgb((int)(Color.red(a)*(1-weight)+Color.red(b)*weight),(int)(Color.green(a)*(1-weight)+Color.green(b)*weight),(int)(Color.blue(a)*(1-weight)+Color.blue(b)*weight));}
    /** Native equivalents of the original cockpit plate geometry, material and highlights.
     * Only drawing changes here: the 12-cell widget geometry stays with DriveNativeLayout. */
    Drawable panel(DriveNativeThemeCatalog.Spec theme,DriveNativeDesign.Resolved colors,DriveNativeLayout.Kind kind,boolean selected,float density){
        final int accent=kind==null?colors.accent:colors.cardAccent(kind),radius=kind==null?colors.radius:colors.cardRadius(kind);
        final String form=kind!=null&&colors.design.shapes.containsKey(kind)?colors.design.shapes.get(kind):colors.design.shape;
        final String id=theme.id;
        final boolean bevel="obsidian".equals(id)&&"theme".equals(form);
        final String material="obsidian".equals(id)?"matte-graphite":"silver-light".equals(id)?"brushed-metal":
            "titanium-metal".equals(id)?"champagne-metal":"egyptian-gt".equals(id)?"carbon-fiber":null;
        final Bitmap texture=kind==null?null:frame(context,"materials",material);
        return new Drawable(){
            final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
            @Override public void draw(Canvas c){
                RectF b=new RectF(getBounds());if(b.width()<2||b.height()<2)return;
                b.inset(.6f,.6f);float r=Math.min(Math.min(b.width(),b.height())/3,Math.max(2,radius*density)),cut=Math.min(16*density,Math.min(b.width(),b.height())*.14f);
                Path outline=new Path();
                if(bevel){outline.moveTo(b.left+cut,b.top);outline.lineTo(b.right,b.top);outline.lineTo(b.right,b.bottom-cut);outline.lineTo(b.right-cut,b.bottom);outline.lineTo(b.left,b.bottom);outline.lineTo(b.left,b.top+cut);outline.close();}
                else outline.addRoundRect(b,r,r,Path.Direction.CW);
                int top=mix(colors.surface,Color.WHITE,colors.dark?.10f:.28f),middle=colors.surface,bottom=mix(colors.surface,colors.background,.36f);
                int edge=mix(colors.surface,accent,colors.dark?.60f:.38f);
                if("obsidian".equals(id)){top=mix(colors.surface,colors.dark?0xff8c7262:0xfff8f4ef,.19f);bottom=mix(colors.background,colors.surface,.40f);}
                else if("silver-light".equals(id)){top=colors.dark?0xff3a4c5d:0xfff8fcff;middle=colors.dark?0xff273b4c:0xffd7e0e8;bottom=colors.dark?0xff172533:0xffb6c4cf;edge=colors.dark?0xff628299:0xffadbfcf;}
                else if("titanium-metal".equals(id)){top=mix(colors.surface,colors.dark?0xffd1b8d7:0xfffffcf5,.22f);bottom=mix(colors.surface,colors.dark?0xff241d30:0xffc2b2c2,.48f);}
                else if("crystal".equals(id)){top=mix(colors.surface,accent,.23f);bottom=mix(colors.surface,colors.background,.56f);}
                else if("egyptian-gt".equals(id)){top=mix(colors.surface,accent,.12f);bottom=mix(colors.surface,colors.background,.68f);}
                if(kind!=null&&colors.design.tones.containsKey(kind)&&!"theme".equals(colors.design.tones.get(kind))){top=mix(top,accent,.23f);middle=mix(middle,accent,.10f);bottom=mix(bottom,accent,.08f);edge=accent;}
                c.save();c.clipPath(outline);
                p.setStyle(Paint.Style.FILL);p.setShader(new LinearGradient(b.left,b.top,b.right,b.bottom,new int[]{top,middle,bottom},new float[]{0,.45f,1},Shader.TileMode.CLAMP));c.drawRect(b,p);p.setShader(null);
                if(texture!=null){p.setColor(Color.WHITE);p.setAlpha(colors.dark?36:28);c.drawBitmap(texture,null,b,p);p.setAlpha(255);}
                if("crystal".equals(id)){
                    p.setShader(new RadialGradient(b.left+b.width()*.18f,b.top,b.width()*.8f,new int[]{0x55ffffff,0x00ffffff},null,Shader.TileMode.CLAMP));c.drawRect(b,p);p.setShader(null);
                }
                if("silver-light".equals(id)||"obsidian".equals(id)||"titanium-metal".equals(id)){
                    p.setColor(mix(bottom,colors.background,.5f));c.drawRect(b.left,b.bottom-Math.min(3.5f*density,b.height()*.08f),b.right,b.bottom,p);
                }
                p.setShader(new LinearGradient(b.left,b.top,b.left,b.top+Math.max(3,b.height()*.18f),0x55ffffff,0x00ffffff,Shader.TileMode.CLAMP));c.drawRect(b.left,b.top,b.right,b.top+b.height()*.18f,p);p.setShader(null);c.restore();
                p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(Math.max(1,(selected?2.5f:1f)*density));p.setColor(selected?accent:edge);c.drawPath(outline,p);p.setStyle(Paint.Style.FILL);
                if("egyptian-gt".equals(id)&&kind!=null){p.setColor(accent);c.drawRoundRect(b.left+6*density,b.top+5*density,b.left+Math.min(b.width()*.22f,25*density),b.top+6.7f*density,density,density,p);}
            }
            @Override public void setAlpha(int alpha){p.setAlpha(alpha);}
            @Override public void setColorFilter(ColorFilter filter){p.setColorFilter(filter);}
            @Override public int getOpacity(){return android.graphics.PixelFormat.TRANSLUCENT;}
        };
    }
    private static String wallpaper(String name){
        switch(name){case "road":return "night-circuit";case "horizon":return "coastal-sunset";case "mountain":return "mountain-sunset";
        case "grid":return "night-city";case "gradient":return "golden-abstract";case "ambient":return "neon-wave";default:return null;}
    }
    private Bitmap image(String name){return assetImage("wallpapers",name);}
    private static final android.util.LruCache<String,Bitmap> frames=new android.util.LruCache<>(8);
    private static Bitmap frame(Context context,String group,String name){
        if(name==null)return null;String key=group+"/"+name;Bitmap hit=frames.get(key);if(hit!=null)return hit;
        try(InputStream in=context.getAssets().open("public/design-studio/production-assets/"+key+".webp")){
            BitmapFactory.Options opts=new BitmapFactory.Options();opts.inSampleSize=2;Bitmap b=BitmapFactory.decodeStream(in,null,opts);
            if(b!=null)frames.put(key,b);return b;
        }catch(Exception unavailable){return null;}
    }
    private static void frameDraw(Canvas c,Paint p,Bitmap b,float cx,float cy,float maxW,float maxH,int opacity){
        if(b==null||maxW<=0||maxH<=0)return;float f=Math.min(maxW/b.getWidth(),maxH/b.getHeight()),w=b.getWidth()*f,h=b.getHeight()*f;
        p.setShader(null);p.setColor(Color.WHITE);p.setAlpha(opacity);p.setFilterBitmap(true);
        c.drawBitmap(b,null,new RectF(cx-w/2,cy-h/2,cx+w/2,cy+h/2),p);p.setAlpha(255);
    }

    private Bitmap assetImage(String group,String name){
        if(name==null)return null;String key=group+"/"+name;if(images.containsKey(key))return images.get(key);
        Bitmap b=null;
        try(InputStream in=context.getAssets().open("public/design-studio/production-assets/"+group+"/"+name+".webp")){
            BitmapFactory.Options options=new BitmapFactory.Options();options.inSampleSize=2;b=BitmapFactory.decodeStream(in,null,options);
        }catch(Exception unavailable){}
        images.put(key,b);return b;
    }
    Drawable background(DriveNativeThemeCatalog.Spec theme,DriveNativeDesign.Resolved p){
        Bitmap chosen=image(wallpaper(p.wall));
        // Theme-specific material textures reuse the approved Studio assets instead
        // of handing five different names the same flat gradient.
        if(chosen==null&&"theme".equals(p.design.wall)&&!"amoled".equals(p.mode)){
            String material="obsidian".equals(theme.id)?"matte-graphite":"silver-light".equals(theme.id)?"brushed-metal":"titanium-metal".equals(theme.id)?"radial-metal":null;
            if(material!=null)chosen=assetImage("materials",material);
        }
        if("personal".equals(p.wall)){
            boolean wide=context.getResources().getConfiguration().orientation==android.content.res.Configuration.ORIENTATION_LANDSCAPE;
            java.io.File file=DriveNativePhotoActivity.photoFile(context,theme.id,wide);
            String key="personal:"+file.getName()+":"+file.lastModified();
            if(images.containsKey(key))chosen=images.get(key);else{chosen=file.isFile()?BitmapFactory.decodeFile(file.getAbsolutePath()):null;images.put(key,chosen);}
        }
        final Bitmap b=chosen;return new Drawable(){
            final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
            @Override public void draw(Canvas canvas){
                Rect r=getBounds();if(r.width()<=0||r.height()<=0)return;
                int end=mix(p.background,p.surface,.72f);
                paint.setShader(("solid".equals(p.wall)||"amoled".equals(p.mode))?null:new LinearGradient(r.left,r.top,r.right,r.bottom,p.background,end,Shader.TileMode.CLAMP));
                paint.setColor(p.background);canvas.drawRect(r,paint);paint.setShader(null);
                if(b!=null){
                    float factor=Math.max(r.width()/(float)b.getWidth(),r.height()/(float)b.getHeight());
                    float w=b.getWidth()*factor,h=b.getHeight()*factor;paint.setColor(Color.WHITE);
                    canvas.drawBitmap(b,null,new RectF(r.centerX()-w/2,r.centerY()-h/2,r.centerX()+w/2,r.centerY()+h/2),paint);
                    paint.setColor((p.dark?0x99000000:0xb8000000)|(p.background&0x00ffffff));canvas.drawRect(r,paint);
                }else if("carbon".equals(p.wall)){
                    paint.setColor(mix(p.background,p.ink,.08f));float step=Math.max(5,context.getResources().getDisplayMetrics().density*6);
                    for(float x=r.left-r.height();x<r.right;x+=step)canvas.drawLine(x,r.bottom,x+r.height(),r.top,paint);
                }
            }
            @Override public void setAlpha(int alpha){paint.setAlpha(alpha);}
            @Override public void setColorFilter(ColorFilter filter){paint.setColorFilter(filter);}
            @Override public int getOpacity(){return android.graphics.PixelFormat.OPAQUE;}
        };
    }
    private static String vehicleAsset(String type,String view){
        switch(type){
            case "sedan":case "coupe":case "suv":return type+("-"+("three-quarter".equals(view)?"three-quarter":"side"));
            case "pickup":case "hatchback":return type+"-side";
            case "motorcycle":case "scooter":case "sportbike":case "cruiser":case "adventure":return type;
            default:return null;
        }
    }
    View vehicle(DriveNativeDesign.Resolved style){
        final Bitmap bitmap=assetImage("vehicles",vehicleAsset(style.vehicle,style.view));
        return new View(context){
            final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
            @Override protected void onDraw(Canvas c){
                float w=getWidth(),h=getHeight();if(w<=0||h<=0)return;
                if(bitmap!=null){
                    float f=Math.min(w/(float)bitmap.getWidth(),h/(float)bitmap.getHeight()),bw=bitmap.getWidth()*f,bh=bitmap.getHeight()*f;
                    c.drawBitmap(bitmap,null,new RectF((w-bw)/2,(h-bh)/2,(w+bw)/2,(h+bh)/2),p);return;
                }
                // Generic vector silhouette for van/wagon where the production catalog has no bitmap.
                float l=w*.09f,r=w*.91f,t=h*.19f,b=h*.74f;Path outline=new Path();
                outline.moveTo(l,b);outline.lineTo(l+w*.02f,h*.44f);outline.lineTo(l+w*.16f,t);
                outline.lineTo(r-w*.23f,t);outline.lineTo(r-w*.04f,h*.44f);outline.lineTo(r,b);outline.close();
                p.setColor(mix(style.surface,style.accent,.55f));c.drawPath(outline,p);
                p.setColor(style.background);c.drawRoundRect(l+w*.20f,t+h*.04f,r-w*.24f,h*.42f,5,5,p);
                p.setColor(style.ink);float radius=Math.min(h*.13f,w*.065f);
                c.drawCircle(w*.25f,b,radius,p);c.drawCircle(w*.75f,b,radius,p);
            }
        };
    }
    // Schematic/example content is only attached by the parked QA editor or gallery.
    // It is never a location, route, sensor report or active media session.
    static double sampleValue(DriveNativeLayout.Kind k){switch(k){case RPM:return 2400;case ENGINE_TEMP:return 89;case VOLTAGE:return 13.8;case FUEL:return 74;default:return 82;}}
    static String previewText(DriveNativeLayout.Kind k,boolean ar){switch(k){
        case MAP:return ar?"خريطة توضيحية":"Map sample";
        case MEDIA:return ar?"موسيقى • مثال":"Music • Sample";
        case OBD:return "2,400 RPM  ·  89°C  ·  13.8V";
        case TRIP:return "12.4 km  ·  18 min";
        case WEATHER:return "26°C";
        case PRAYER:return ar?"المغرب • 17:48":"Maghrib • 17:48";
        case VEHICLE:return ar?"مركبة توضيحية":"Vehicle sample";
        case MAINTENANCE:return ar?"الصيانة • مثال":"Maintenance • Sample";
        default:return "—";
    }}
    static String previewName(DriveNativeLayout.Kind k,boolean ar){switch(k){
        case MAP:return ar?"الملاحة":"Navigation";case MEDIA:return ar?"الموسيقى":"Music";case CLOCK:return ar?"الساعة":"Clock";case SPEED:return ar?"السرعة":"Speed";case TRIP:return ar?"الرحلة":"Trip";case OBD:return "OBD";case VEHICLE:return ar?"المركبة":"Vehicle";case WEATHER:return ar?"الطقس":"Weather";case PRAYER:return ar?"الصلاة":"Prayer";case MAINTENANCE:return ar?"الصيانة":"Maintenance";case ENGINE_TEMP:return ar?"الحرارة":"Coolant";case VOLTAGE:return ar?"الفولت":"Voltage";case FUEL:return ar?"الوقود":"Fuel";default:return k.name();}}
    View sample(DriveNativeLayout.Kind k,DriveNativeDesign.Resolved style,boolean ar){
        switch(k){
            case SPEED:case RPM:case ENGINE_TEMP:case VOLTAGE:case FUEL:
                Gauge gauge=new Gauge(context,style,style.cardAccent(k),k);gauge.data(sampleValue(k),2400,ar?"مثال":"Sample");return gauge;
            case CLOCK:return new Clock(context,style,style.cardAccent(k),true);
            case VEHICLE:return vehicle(style);
            case MAP:return new MapSample(context,style);
            default:
                LinearLayout content=new LinearLayout(context);content.setOrientation(LinearLayout.VERTICAL);content.setGravity(android.view.Gravity.CENTER);
                TextView value=new TextView(context);value.setGravity(android.view.Gravity.CENTER);value.setTypeface(typeface(style.font));value.setTextColor(style.ink);value.setMaxLines(2);value.setTextSize(13);value.setText(previewText(k,ar));content.addView(value,new LinearLayout.LayoutParams(-1,-2));
                if(k==DriveNativeLayout.Kind.MEDIA){
                    TextView actions=new TextView(context);actions.setText("◀   ▶   ▶▶");actions.setTextSize(14);actions.setGravity(android.view.Gravity.CENTER);actions.setTextColor(style.accent);content.addView(actions,new LinearLayout.LayoutParams(-1,-2));
                }return content;
        }
    }
    static final class MapSample extends View {
        final DriveNativeDesign.Resolved style;final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        MapSample(Context context,DriveNativeDesign.Resolved style){super(context);this.style=style;setContentDescription("Illustrative map; not live navigation");}
        @Override protected void onDraw(Canvas canvas){
            float w=getWidth(),h=getHeight(),m=Math.min(w,h);if(m<2)return;
            p.setColor(mix(style.surface,style.background,.55f));canvas.drawRoundRect(0,0,w,h,m*.045f,m*.045f,p);
            p.setStrokeCap(Paint.Cap.ROUND);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(Math.max(1,m*.012f));
            p.setColor(mix(style.surface,style.muted,.27f));
            for(int i=-2;i<8;i++){Path road=new Path();road.moveTo(w*i/5f,0);road.lineTo(w*(i+1.6f)/5f,h*.50f);road.lineTo(w*(i+1)/5f,h);canvas.drawPath(road,p);}
            for(int i=1;i<6;i++){float y=h*i/6f;canvas.drawLine(0,y,w,y+h*.06f,p);}
            Path route=new Path();route.moveTo(w*.40f,h*.82f);route.lineTo(w*.53f,h*.56f);route.lineTo(w*.37f,h*.40f);route.lineTo(w*.62f,h*.14f);
            p.setStrokeJoin(Paint.Join.ROUND);p.setColor(mix(style.background,style.accent,.35f));p.setStrokeWidth(m*.045f);canvas.drawPath(route,p);p.setColor(style.accent);p.setStrokeWidth(m*.022f);canvas.drawPath(route,p);
            p.setStyle(Paint.Style.FILL);p.setColor(style.ink);Path arrow=new Path();arrow.moveTo(w*.40f,h*.74f);arrow.lineTo(w*.36f,h*.84f);arrow.lineTo(w*.40f,h*.82f);arrow.lineTo(w*.44f,h*.84f);arrow.close();canvas.drawPath(arrow,p);
            p.setColor(style.accent);canvas.drawCircle(w*.62f,h*.14f,m*.030f,p);
        }
    }
    // The thumbnail uses the exact orientation-specific board, card style and real
    // gauge/clock renderer, without attaching live map or vehicle services.
    static final class BoardPreview extends ViewGroup {
        final DriveNativeLayout layout;final boolean wide;final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        final DriveNativeDesign.Resolved style;
        BoardPreview(Context c,DriveNativeArt art,DriveNativeThemeCatalog.Spec theme,DriveNativeDesign.Resolved style,DriveNativeLayout layout,boolean wide,boolean ar){
            super(c);this.layout=layout;this.wide=wide;this.style=style;setWillNotDraw(false);setBackground(art.background(theme,style));
            setContentDescription((ar?theme.ar:theme.en)+(wide?" landscape":" portrait")+" layout preview");
            for(DriveNativeLayout.Card card:layout.cards()){
                LinearLayout tile=new LinearLayout(c);tile.setOrientation(LinearLayout.VERTICAL);tile.setBackground(art.panel(theme,style,card.kind,false,c.getResources().getDisplayMetrics().density*.45f));
                TextView label=new TextView(c);label.setText(previewName(card.kind,ar));label.setTypeface(typeface(style.font));label.setTextColor(style.ink);label.setTextSize(8);label.setGravity(android.view.Gravity.CENTER);label.setMaxLines(1);tile.addView(label,new LinearLayout.LayoutParams(-1,-2));
                tile.addView(art.sample(card.kind,style,ar),new LinearLayout.LayoutParams(-1,0,1));addView(tile,new LayoutParams(-1,-1));
            }
        }
        private int boardW,boardH,left,top,head;
        @Override protected void onMeasure(int ws,int hs){
            int w=MeasureSpec.getSize(ws),h=MeasureSpec.getSize(hs);float aspect=wide?1.78f:.55f;
            boardW=Math.min(w,(int)(h*aspect));boardH=Math.min(h,(int)(w/aspect));left=(w-boardW)/2;top=(h-boardH)/2;head=Math.max(8,boardH/10);
            for(int i=0;i<getChildCount();i++){DriveNativeLayout.Card k=layout.cards().get(i);int cw=Math.max(0,k.w*boardW/12-2),ch=Math.max(0,k.h*(boardH-head)/12-2);getChildAt(i).measure(MeasureSpec.makeMeasureSpec(cw,MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(ch,MeasureSpec.EXACTLY));}
            setMeasuredDimension(w,h);
        }
        @Override protected void onLayout(boolean changed,int l,int t,int r,int b){
            for(int i=0;i<getChildCount();i++){DriveNativeLayout.Card k=layout.cards().get(i);View v=getChildAt(i);int x=left+k.x*boardW/12+1,y=top+head+k.y*(boardH-head)/12+1;v.layout(x,y,x+v.getMeasuredWidth(),y+v.getMeasuredHeight());}
        }
        @Override protected void onDraw(Canvas c){super.onDraw(c);p.setColor(style.accent);p.setTypeface(Typeface.DEFAULT_BOLD);p.setTextSize(Math.max(8,head*.55f));p.setTextAlign(Paint.Align.CENTER);c.drawText("DRIVE MODE",left+boardW*.5f,top+head*.72f,p);}
    }
    /** Native instrument families cover the existing Studio gauge IDs with visually distinct faces.
     * No sample speed, fuel, temperature, voltage or RPM is ever represented as a live reading. */
    static final class Gauge extends View {
        private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        private final DriveNativeDesign.Resolved style;private final int accent;
        private final DriveNativeLayout.Kind kind;
        private double value=Double.NaN,rpm=Double.NaN;
        private String source="";
        Gauge(Context c,DriveNativeDesign.Resolved s,int hue){this(c,s,hue,DriveNativeLayout.Kind.SPEED);}
        Gauge(Context c,DriveNativeDesign.Resolved s,int hue,DriveNativeLayout.Kind metric){super(c);style=s;accent=hue;kind=metric;setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);}
        void data(double speed,double engine,String origin){if(Double.compare(value,speed)==0&&Double.compare(rpm,engine)==0&&source.equals(origin))return;
            value=speed;rpm=engine;source=origin;setContentDescription(display()+" "+unit()+(source.isEmpty()?"":" "+source));invalidate();}
        private String unit(){switch(kind){case RPM:return "RPM";case ENGINE_TEMP:return "°C";case VOLTAGE:return "V";case FUEL:return "%";default:return "km/h";}}
        private String display(){return !Double.isFinite(value)?"—":kind==DriveNativeLayout.Kind.VOLTAGE?String.format(java.util.Locale.ROOT,"%.1f",value):String.valueOf(Math.round(value));}
        private double fraction(){double lo=kind==DriveNativeLayout.Kind.ENGINE_TEMP?-40:0,hi=kind==DriveNativeLayout.Kind.RPM?8000:kind==DriveNativeLayout.Kind.ENGINE_TEMP?130:kind==DriveNativeLayout.Kind.VOLTAGE?16:kind==DriveNativeLayout.Kind.FUEL?100:240;
            return Double.isFinite(value)?Math.max(0,Math.min(1,(value-lo)/(hi-lo))):0;}
        private String face(){return kind==DriveNativeLayout.Kind.RPM?style.rpmFace:kind==DriveNativeLayout.Kind.SPEED?style.gauge:style.technicalFace;}
        private String frameName(String face){
            if(is(face,"luxury-analog","egyptian-gt","apex-gt"))return "luxury-gold";
            if(is(face,"retro-analog","retro"))return "retro-brass";
            if(is(face,"sport-bar","track-sport","road-sport","pro-sport","motorcycle"))return "motorsport-carbon";
            if(is(face,"pro-digital","digital","legacy-digital","numeric","segment"))return "digital-rect";
            if(is(face,"hud","blue-hud","neon-pulse"))return "future-octagon";
            if(is(face,"ring","crystal","titanium","pro-minimal"))return "signature-steel";
            if(is(face,"pro-classic","classic","analog","light-arc"))return "signature-arc";
            return null;
        }
        private void line(Canvas c,float x,float y,float xx,float yy,int color,float width){paint.setStyle(Paint.Style.STROKE);paint.setColor(color);paint.setStrokeWidth(width);paint.setStrokeCap(Paint.Cap.ROUND);c.drawLine(x,y,xx,yy,paint);paint.setStyle(Paint.Style.FILL);}
        private void arc(Canvas c,RectF box,float start,float sweep,int color,float width){paint.setStyle(Paint.Style.STROKE);paint.setColor(color);paint.setStrokeWidth(width);paint.setStrokeCap(Paint.Cap.ROUND);c.drawArc(box,start,sweep,false,paint);paint.setStyle(Paint.Style.FILL);}
        private void text(Canvas c,String value,float x,float y,float size,int color,boolean bold,boolean mono){paint.setColor(color);paint.setTextAlign(Paint.Align.CENTER);paint.setTextSize(size);paint.setTypeface(Typeface.create(mono?"monospace":"sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));c.drawText(value,x,y-(paint.ascent()+paint.descent())/2,paint);}
        private boolean is(String f,String... names){for(String n:names)if(n.equals(f))return true;return false;}
        @Override protected void onDraw(Canvas c){
            super.onDraw(c);float w=getWidth(),h=getHeight(),m=Math.min(w,h);if(m<4)return;
            float cx=w*.5f,cy=h*.47f,r=m*.37f;double frac=fraction();String display=display(),face=face();int track=mix(style.surface,style.muted,.30f);
            boolean digital=is(face,"digital","pro-digital","legacy-digital","hud","blue-hud","numeric","segment");
            boolean bars=is(face,"linear","sport-bar","track-sport","pit-lane","pro-sport","bar","motorcycle");
            // Existing art is a frame, never a baked reading. Live numeric data
            // remains native text. Light themes retain clean high-contrast dials.
            if(kind==DriveNativeLayout.Kind.SPEED&&!is(face,"dual","egyptian-gt","apex-gt","hybrid")&&(style.dark||"pro-digital".equals(face))){
                Bitmap border=frame(getContext(),"gauge-frames",frameName(face));
                frameDraw(c,paint,border,w*.5f,h*.47f,w*.91f,h*.94f,170);
            }
            if(digital||bars){
                boolean inset="pro-digital".equals(face);
                int digitalInk=inset?0xfff4fbff:style.ink,digitalMuted=inset?0xffc0d8eb:style.muted,digitalAccent=inset?0xffa7d3f4:accent;
                if(inset){paint.setShader(new LinearGradient(0,h*.12f,0,h*.89f,0xff172b3c,0xff081522,Shader.TileMode.CLAMP));c.drawRoundRect(w*.12f,h*.12f,w*.88f,h*.90f,m*.10f,m*.10f,paint);paint.setShader(null);paint.setStyle(Paint.Style.STROKE);paint.setColor(0xff748a9e);paint.setStrokeWidth(m*.018f);c.drawRoundRect(w*.12f,h*.12f,w*.88f,h*.90f,m*.10f,m*.10f,paint);paint.setStyle(Paint.Style.FILL);}
                boolean hud=is(face,"hud","blue-hud"),numeric="numeric".equals(face),seg="segment".equals(face),sport=is(face,"track-sport","pro-sport","motorcycle");
                if(hud){line(c,w*.12f,h*.18f,w*.88f,h*.18f,accent,m*.018f);line(c,w*.13f,h*.18f,w*.08f,h*.30f,accent,m*.018f);line(c,w*.87f,h*.18f,w*.92f,h*.30f,accent,m*.018f);}
                if(sport){text(c,unit(),cx,h*.17f,m*.11f,style.muted,false,true);}
                text(c,display,cx,h*(numeric?.45f:.40f),m*(display.length()>4?.32f:.43f),hud?digitalAccent:digitalInk,true,digital);
                if(!numeric){
                    int count=seg?8:bars?20:12;float gap=w*.8f/count;
                    for(int i=0;i<count;i++){float x=w*.10f+i*gap,top=h*.70f-(sport?(i/(float)count)*h*.08f:0);
                        int hue=i<Math.ceil(frac*count)?digitalAccent:inset?0xff3f596a:track;
                        if(sport&&i>=count-3&&i<Math.ceil(frac*count))hue=0xffd45b45;
                        if("pit-lane".equals(face))line(c,x,top,x+gap*.62f,top,mix(hue,style.ink,.12f),m*.028f);
                        else line(c,x,top,x+gap*.67f,top,hue,m*(seg?.085f:bars?.050f:.04f));
                    }
                }
                if(!sport)text(c,unit(),cx,h*.87f,m*.12f,digitalMuted,false,digital);return;
            }
            boolean twin=kind==DriveNativeLayout.Kind.SPEED&&is(face,"dual","egyptian-gt","apex-gt","hybrid");
            boolean circular=is(face,"ring","crystal","neon-pulse"),thin=is(face,"pro-minimal","minimal","titanium","light-arc"),needle=is(face,"pro-classic","classic","analog","luxury-analog","retro-analog","road-sport","hybrid");
            if(twin){cx=w*.29f;r=Math.min(w*.22f,h*.35f);}
            if("light-arc".equals(face))cy=h*.59f;
            RectF box=new RectF(cx-r,cy-r,cx+r,cy+r);float start=circular?-90:"light-arc".equals(face)?180:142,sweep=circular?360:"light-arc".equals(face)?180:256;
            float stroke=thin?m*.025f:circular?m*.08f:m*.045f;
            if("neon-pulse".equals(face)||"crystal".equals(face))arc(c,box,start,sweep,mix(style.surface,accent,.18f),stroke*1.7f);
            if("luxury-analog".equals(face)||"retro-analog".equals(face)){
                RectF outer=new RectF(box);outer.inset(-m*.025f,-m*.025f);arc(c,outer,0,360,mix(accent,style.muted,.45f),m*.012f);
            }
            arc(c,box,start,sweep,track,stroke);
            if(frac>0)arc(c,box,start,(float)(sweep*frac),accent,stroke);
            if(needle||twin||"road-sport".equals(face)||circular||thin){
                int ticks="retro-analog".equals(face)?24:"luxury-analog".equals(face)?16:12;
                for(int i=0;i<=ticks;i++){
                    double a=Math.toRadians(start+sweep*i/ticks);float outer=r*.93f,inner=r*(i%2==0?.83f:.89f);
                    line(c,cx+(float)Math.cos(a)*inner,cy+(float)Math.sin(a)*inner,cx+(float)Math.cos(a)*outer,cy+(float)Math.sin(a)*outer,i%2==0?style.ink:style.muted,m*.008f);
                    if(kind==DriveNativeLayout.Kind.SPEED&&!twin&&!circular&&(i%3==0)&&r>28){
                        float labelR=r*.69f;text(c,String.valueOf(Math.round(240f*i/ticks)),cx+(float)Math.cos(a)*labelR,cy+(float)Math.sin(a)*labelR,m*.055f,style.muted,false,false);
                    }
                }
                if(needle&&Double.isFinite(value)){double a=Math.toRadians(start+sweep*frac);line(c,cx,cy,cx+(float)Math.cos(a)*r*.68f,cy+(float)Math.sin(a)*r*.68f,accent,m*.023f);}
            }
            float numY=needle&&!twin?h*.68f:h*.46f;
            text(c,display,cx,numY,m*(twin?.23f:display.length()>4?.22f:.28f),style.ink,true,false);
            text(c,unit(),cx,needle&&!twin?h*.85f:h*.66f,m*.10f,style.muted,false,false);
            if(twin){
                float xx=w*.75f,rr=Math.min(w*.18f,h*.29f);RectF second=new RectF(xx-rr,cy-rr,xx+rr,cy+rr);
                arc(c,second,142,256,track,m*.03f);if(Double.isFinite(rpm))arc(c,second,142,(float)(256*Math.min(1,rpm/8000)),accent,m*.03f);
                text(c,Double.isFinite(rpm)?String.valueOf(Math.round(rpm)):"—",xx,cy,m*.14f,style.ink,true,false);
                text(c,"RPM",xx,cy+m*.13f,m*.09f,style.muted,false,false);
            }
        }
    }
    /** Clock shares the existing device time; minute changes are refreshed by the dashboard heartbeat. */
    static final class Clock extends View {
        final DriveNativeDesign.Resolved style;final int accent;final boolean sample;final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
        long minute=-1;Clock(Context c,DriveNativeDesign.Resolved s,int hue){this(c,s,hue,false);}
        Clock(Context c,DriveNativeDesign.Resolved s,int hue,boolean sample){super(c);style=s;accent=hue;this.sample=sample;update();}
        void update(){long now=sample?0:System.currentTimeMillis()/60000;if(now!=minute){minute=now;invalidate();}}
        private void text(Canvas c,String text,float x,float y,float size,boolean mono){p.setColor(style.ink);p.setTypeface(Typeface.create(mono?"monospace":"sans-serif",Typeface.BOLD));p.setTextAlign(Paint.Align.CENTER);p.setTextSize(size);c.drawText(text,x,y-(p.ascent()+p.descent())/2,p);}
        private void hand(Canvas c,float x,float y,double angle,float radius,int color,float stroke){p.setColor(color);p.setStrokeWidth(stroke);p.setStrokeCap(Paint.Cap.ROUND);c.drawLine(x,y,x+(float)Math.sin(angle)*radius,y-(float)Math.cos(angle)*radius,p);}
        @Override protected void onDraw(Canvas c){
            float w=getWidth(),h=getHeight(),m=Math.min(w,h),cx=w/2,cy=h/2;if(m<4)return;
            java.util.Calendar time=java.util.Calendar.getInstance();if(sample){time.set(java.util.Calendar.HOUR_OF_DAY,10);time.set(java.util.Calendar.MINUTE,8);time.set(java.util.Calendar.SECOND,0);}
            String fmt="12".equals(style.clockFormat)?"h:mm a":"HH:mm",value=new java.text.SimpleDateFormat(fmt,java.util.Locale.getDefault()).format(time.getTime());
            setContentDescription(value+(sample?" (sample)":""));
            String face=style.clock;
            if(style.dark||java.util.Arrays.asList("luxury","retro","sport","future","vehicle","digital").contains(face)){
                String frameId="luxury".equals(face)?"luxury":"retro".equals(face)?"retro":"sport".equals(face)?"motorsport":"future".equals(face)?"future":"vehicle".equals(face)?"digital-amber":"digital".equals(face)?"digital-blue":null;
                frameDraw(c,p,frame(getContext(),"clock-faces",frameId),cx,cy,w*.94f,h*.94f,style.dark?205:90);
            }
            boolean analog=java.util.Arrays.asList("analog","luxury","sport","retro","dual").contains(face);
            if(analog){
                if("dual".equals(face))cx=w*.28f;
                float r=Math.min("dual".equals(face)?w*.22f:w*.37f,h*.37f);p.setStyle(Paint.Style.STROKE);p.setColor(mix(style.surface,accent,.58f));p.setStrokeWidth(m*("luxury".equals(face)?.035f:.016f));c.drawCircle(cx,cy,r,p);p.setStyle(Paint.Style.FILL);
                int ticks="sport".equals(face)?60:12;for(int i=0;i<ticks;i++){double a=i*2*Math.PI/ticks;float start=r*.84f,end=r*.97f;p.setColor(i%(ticks/12)==0?accent:style.muted);p.setStrokeWidth(m*.009f);c.drawLine(cx+(float)Math.sin(a)*start,cy-(float)Math.cos(a)*start,cx+(float)Math.sin(a)*end,cy-(float)Math.cos(a)*end,p);}
                double min=time.get(java.util.Calendar.MINUTE),hour=time.get(java.util.Calendar.HOUR)+min/60;
                hand(c,cx,cy,hour*2*Math.PI/12,r*.49f,style.ink,m*.028f);hand(c,cx,cy,min*2*Math.PI/60,r*.71f,accent,m*.019f);p.setColor(accent);c.drawCircle(cx,cy,m*.025f,p);
                if("dual".equals(face))text(c,value,w*.73f,cy,Math.min(m*.24f,w*.08f),true);
            }else{
                boolean mono="future".equals(face)||"vehicle".equals(face);float size=Math.min(m*("large".equals(face)?.49f:.40f),w/(value.length()*.62f));
                if("future".equals(face)||"vehicle".equals(face)){p.setColor(accent);p.setStrokeWidth(m*.016f);c.drawLine(w*.14f,h*.20f,w*.86f,h*.20f,p);c.drawLine(w*.14f,h*.80f,w*.86f,h*.80f,p);}
                text(c,value,cx,cy,size,mono);
            }
        }
    }
}
