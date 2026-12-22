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
    private Bitmap image(String name){
        if(name==null)return null;if(images.containsKey(name))return images.get(name);
        Bitmap b=null;
        try(InputStream in=context.getAssets().open("public/design-studio/production-assets/wallpapers/"+name+".webp")){
            BitmapFactory.Options options=new BitmapFactory.Options();options.inSampleSize=2;b=BitmapFactory.decodeStream(in,null,options);
        }catch(Exception unavailable){}
        images.put(name,b);return b;
    }
    Drawable background(DriveNativeThemeCatalog.Spec theme,DriveNativeDesign.Resolved p){
        Bitmap b=image(wallpaper(p.wall));return new Drawable(){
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
    /** Five distinct speedometer faces mapped to the existing Studio IDs. No dummy speed or RPM. */
    static final class Gauge extends View {
        private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        private DriveNativeDesign.Resolved style;private int accent;
        private double value=Double.NaN,rpm=Double.NaN;
        private String source="";
        Gauge(Context c,DriveNativeDesign.Resolved s,int hue){super(c);style=s;accent=hue;setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);}
        void data(double speed,double engine,String origin){if(Double.compare(value,speed)==0&&Double.compare(rpm,engine)==0&&source.equals(origin))return;
            value=speed;rpm=engine;source=origin;setContentDescription(Double.isFinite(value)?Math.round(value)+" km/h "+source:"— km/h");invalidate();}
        private void line(Canvas c,float x,float y,float xx,float yy,int color,float width){paint.setStyle(Paint.Style.STROKE);paint.setColor(color);paint.setStrokeWidth(width);paint.setStrokeCap(Paint.Cap.ROUND);c.drawLine(x,y,xx,yy,paint);paint.setStyle(Paint.Style.FILL);}
        private void arc(Canvas c,RectF box,float start,float sweep,int color,float width){paint.setStyle(Paint.Style.STROKE);paint.setColor(color);paint.setStrokeWidth(width);paint.setStrokeCap(Paint.Cap.ROUND);c.drawArc(box,start,sweep,false,paint);paint.setStyle(Paint.Style.FILL);}
        private void text(Canvas c,String value,float x,float y,float size,int color,boolean bold){paint.setColor(color);paint.setTextAlign(Paint.Align.CENTER);paint.setTextSize(size);paint.setTypeface(Typeface.create("sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));c.drawText(value,x,y-(paint.ascent()+paint.descent())/2,paint);}
        @Override protected void onDraw(Canvas c){
            super.onDraw(c);float w=getWidth(),h=getHeight(),m=Math.min(w,h);if(m<4)return;
            float cx=w*.5f,cy=h*.47f,r=m*.37f;double frac=Double.isFinite(value)?Math.max(0,Math.min(1,value/240.0)):0;
            String display=Double.isFinite(value)?String.valueOf(Math.round(value)):"—";int track=mix(style.surface,style.muted,.30f);
            String face=style.gauge;
            if("pro-digital".equals(face)){
                text(c,display,cx,h*.39f,m*.47f,style.ink,true);
                for(int i=0;i<12;i++){float x=w*.10f+i*w*.067f;line(c,x,h*.69f,x+w*.047f,h*.69f,i<Math.ceil(frac*12)?accent:track,m*.055f);}
                text(c,"km/h",cx,h*.87f,m*.12f,style.muted,false);return;
            }
            if("dual".equals(face)){cx=w*.29f;r=Math.min(w*.22f,h*.35f);}
            RectF box=new RectF(cx-r,cy-r,cx+r,cy+r);
            float start="ring".equals(face)?-90:142,sweep="ring".equals(face)?360:256;
            float stroke="pro-minimal".equals(face)?m*.025f:"ring".equals(face)?m*.08f:m*.047f;
            arc(c,box,start,sweep,track,stroke);
            if(frac>0)arc(c,box,start,(float)(sweep*frac),accent,stroke);
            if("pro-classic".equals(face)||"dual".equals(face)){
                for(int i=0;i<=12;i++){double a=Math.toRadians(start+sweep*i/12);float outer=r*.87f,inner=r*(i%2==0?.72f:.79f);line(c,cx+(float)Math.cos(a)*inner,cy+(float)Math.sin(a)*inner,cx+(float)Math.cos(a)*outer,cy+(float)Math.sin(a)*outer,style.muted,m*.012f);}
                if(Double.isFinite(value)){double a=Math.toRadians(start+sweep*frac);line(c,cx,cy,cx+(float)Math.cos(a)*r*.66f,cy+(float)Math.sin(a)*r*.66f,accent,m*.023f);}
            }
            float numY="pro-classic".equals(face)?h*.69f:h*.47f;
            text(c,display,cx,numY,m*("dual".equals(face)?.23f:.28f),style.ink,true);
            text(c,"km/h",cx,"pro-classic".equals(face)?h*.86f:h*.66f,m*.10f,style.muted,false);
            if("dual".equals(face)){
                float xx=w*.75f,rr=Math.min(w*.18f,h*.29f);RectF second=new RectF(xx-rr,cy-rr,xx+rr,cy+rr);
                arc(c,second,142,256,track,m*.036f);
                if(Double.isFinite(rpm))arc(c,second,142,(float)(256*Math.min(1,rpm/8000)),accent,m*.036f);
                text(c,Double.isFinite(rpm)?String.valueOf(Math.round(rpm)):"—",xx,cy,m*.14f,style.ink,true);
                text(c,"RPM",xx,cy+m*.13f,m*.09f,style.muted,false);
            }
        }
    }
}
