package com.altabloh.app;

import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.view.View;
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
    private static int mix(int a,int b,float weight){return Color.rgb((int)(Color.red(a)*(1-weight)+Color.red(b)*weight),(int)(Color.green(a)*(1-weight)+Color.green(b)*weight),(int)(Color.blue(a)*(1-weight)+Color.blue(b)*weight));}
    static GradientDrawable panel(DriveNativeThemeCatalog.Spec theme,DriveNativeDesign.Resolved colors,DriveNativeLayout.Kind kind,boolean selected,float density){
        int accent=kind==null?colors.accent:colors.cardAccent(kind),radius=kind==null?colors.radius:colors.cardRadius(kind);
        int base=colors.surface,edge=mix(base,accent,colors.dark?.58f:.28f);
        int[] stops;
        if("titanium-metal".equals(theme.id))stops=new int[]{mix(base,Color.WHITE,.18f),base,mix(base,colors.background,.3f)};
        else if("silver-light".equals(theme.id))stops=new int[]{mix(base,Color.WHITE,.17f),base};
        else if("crystal".equals(theme.id))stops=new int[]{mix(base,accent,.20f),base,mix(base,colors.background,.32f)};
        else if("egyptian-gt".equals(theme.id))stops=new int[]{mix(base,accent,.08f),base,mix(base,colors.background,.25f)};
        else stops=new int[]{mix(base,accent,.07f),base};
        GradientDrawable d=new GradientDrawable(GradientDrawable.Orientation.TL_BR,stops);d.setCornerRadius(radius*density);
        d.setStroke(Math.max(1,Math.round((selected?2.5f:1f)*density)),selected?accent:edge);return d;
    }
    private static String wallpaper(String name){
        switch(name){case "road":return "night-circuit";case "horizon":return "coastal-sunset";case "mountain":return "mountain-sunset";
        case "grid":return "night-city";case "gradient":return "golden-abstract";case "ambient":return "neon-wave";default:return null;}
    }
    private Bitmap image(String name){return assetImage("wallpapers",name);}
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
                    paint.setColor((p.dark?0x8e000000:0xd5000000)|(p.background&0x00ffffff));canvas.drawRect(r,paint);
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
        private void line(Canvas c,float x,float y,float xx,float yy,int color,float width){paint.setStyle(Paint.Style.STROKE);paint.setColor(color);paint.setStrokeWidth(width);paint.setStrokeCap(Paint.Cap.ROUND);c.drawLine(x,y,xx,yy,paint);paint.setStyle(Paint.Style.FILL);}
        private void arc(Canvas c,RectF box,float start,float sweep,int color,float width){paint.setStyle(Paint.Style.STROKE);paint.setColor(color);paint.setStrokeWidth(width);paint.setStrokeCap(Paint.Cap.ROUND);c.drawArc(box,start,sweep,false,paint);paint.setStyle(Paint.Style.FILL);}
        private void text(Canvas c,String value,float x,float y,float size,int color,boolean bold,boolean mono){paint.setColor(color);paint.setTextAlign(Paint.Align.CENTER);paint.setTextSize(size);paint.setTypeface(Typeface.create(mono?"monospace":"sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));c.drawText(value,x,y-(paint.ascent()+paint.descent())/2,paint);}
        private boolean is(String f,String... names){for(String n:names)if(n.equals(f))return true;return false;}
        @Override protected void onDraw(Canvas c){
            super.onDraw(c);float w=getWidth(),h=getHeight(),m=Math.min(w,h);if(m<4)return;
            float cx=w*.5f,cy=h*.47f,r=m*.37f;double frac=fraction();String display=display(),face=face();int track=mix(style.surface,style.muted,.30f);
            boolean digital=is(face,"digital","pro-digital","legacy-digital","hud","blue-hud","numeric","segment");
            boolean bars=is(face,"linear","sport-bar","track-sport","pit-lane","pro-sport","bar","motorcycle");
            if(digital||bars){
                boolean hud=is(face,"hud","blue-hud"),numeric="numeric".equals(face),seg="segment".equals(face),sport=is(face,"track-sport","pro-sport","motorcycle");
                if(hud){line(c,w*.12f,h*.18f,w*.88f,h*.18f,accent,m*.018f);line(c,w*.13f,h*.18f,w*.08f,h*.30f,accent,m*.018f);line(c,w*.87f,h*.18f,w*.92f,h*.30f,accent,m*.018f);}
                if(sport){text(c,unit(),cx,h*.17f,m*.11f,style.muted,false,true);}
                text(c,display,cx,h*(numeric?.45f:.40f),m*(display.length()>4?.32f:.43f),hud?accent:style.ink,true,digital);
                if(!numeric){
                    int count=seg?8:bars?20:12;float gap=w*.8f/count;
                    for(int i=0;i<count;i++){float x=w*.10f+i*gap,top=h*.70f-(sport?(i/(float)count)*h*.08f:0);
                        int hue=i<Math.ceil(frac*count)?accent:track;
                        if(sport&&i>=count-3&&i<Math.ceil(frac*count))hue=0xffd45b45;
                        if("pit-lane".equals(face))line(c,x,top,x+gap*.62f,top,mix(hue,style.ink,.12f),m*.028f);
                        else line(c,x,top,x+gap*.67f,top,hue,m*(seg?.085f:bars?.050f:.04f));
                    }
                }
                if(!sport)text(c,unit(),cx,h*.87f,m*.12f,style.muted,false,digital);return;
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
            if(needle||twin||"road-sport".equals(face)){
                int ticks="retro-analog".equals(face)?24:"luxury-analog".equals(face)?16:12;
                for(int i=0;i<=ticks;i++){double a=Math.toRadians(start+sweep*i/ticks);float outer=r*.87f,inner=r*(i%2==0?.70f:.80f);line(c,cx+(float)Math.cos(a)*inner,cy+(float)Math.sin(a)*inner,cx+(float)Math.cos(a)*outer,cy+(float)Math.sin(a)*outer,style.muted,m*.009f);}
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
        final DriveNativeDesign.Resolved style;final int accent;final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        long minute=-1;Clock(Context c,DriveNativeDesign.Resolved s,int hue){super(c);style=s;accent=hue;update();}
        void update(){long now=System.currentTimeMillis()/60000;if(now!=minute){minute=now;invalidate();}}
        private void text(Canvas c,String text,float x,float y,float size,boolean mono){p.setColor(style.ink);p.setTypeface(Typeface.create(mono?"monospace":"sans-serif",Typeface.BOLD));p.setTextAlign(Paint.Align.CENTER);p.setTextSize(size);c.drawText(text,x,y-(p.ascent()+p.descent())/2,p);}
        private void hand(Canvas c,float x,float y,double angle,float radius,int color,float stroke){p.setColor(color);p.setStrokeWidth(stroke);p.setStrokeCap(Paint.Cap.ROUND);c.drawLine(x,y,x+(float)Math.sin(angle)*radius,y-(float)Math.cos(angle)*radius,p);}
        @Override protected void onDraw(Canvas c){
            float w=getWidth(),h=getHeight(),m=Math.min(w,h),cx=w/2,cy=h/2;if(m<4)return;
            java.util.Calendar time=java.util.Calendar.getInstance();
            String fmt="12".equals(style.clockFormat)?"h:mm a":"HH:mm",value=new java.text.SimpleDateFormat(fmt,java.util.Locale.getDefault()).format(time.getTime());
            setContentDescription(value);
            String face=style.clock;boolean analog=java.util.Arrays.asList("analog","luxury","sport","retro","dual").contains(face);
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
