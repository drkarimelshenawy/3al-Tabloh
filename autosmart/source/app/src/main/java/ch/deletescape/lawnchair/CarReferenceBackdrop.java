package ch.deletescape.lawnchair;

import android.content.res.Resources;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.drawable.Drawable;

/** Uses the same mountain artwork without stretching the peak or bottom light in portrait. */
public final class CarReferenceBackdrop extends Drawable {
    private final Bitmap art;
    private final boolean raml;
    private final boolean line, goldRoad, orbit, sideA;
    private final String favorites;
    private final CarPulsePalette pulse;
    private final android.graphics.Path fold=new android.graphics.Path();
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
    private final Rect source=new Rect();
    private final RectF dest=new RectF();

    public CarReferenceBackdrop(Resources resources) {
        this(resources, false);
    }

    public CarReferenceBackdrop(Resources resources, boolean raml) {
        this(resources, raml ? CarEditionLayout.RAML : CarEditionLayout.BLUE);
    }

    public CarReferenceBackdrop(Resources resources, String theme) {
        this(resources,theme,0);
    }

    public CarReferenceBackdrop(Resources resources, String theme,int palette) {
        raml=CarEditionLayout.RAML.equals(theme);
        line=CarEditionLayout.LINE.equals(theme);
        goldRoad=CarEditionLayout.GOLD_ROAD.equals(theme);
        orbit=CarEditionLayout.ORBIT.equals(theme);
        sideA=CarEditionLayout.SIDE_A.equals(theme);
        favorites=resources.getString(R.string.car_theme_favorites);
        pulse=CarEditionLayout.PULSE.equals(theme)?CarPulsePalette.at(palette):null;
        art=line||orbit||sideA||pulse!=null?null:BitmapFactory.decodeResource(resources,
                goldRoad?R.drawable.car_gold_road:raml?R.drawable.car_raml_dunes:R.drawable.car_mountain);
    }

    @Override public void draw(Canvas canvas) {
        Rect b=getBounds();
        if(b.isEmpty())return;
        if(line){drawLine(canvas,b);return;}
        if(goldRoad){drawGoldRoad(canvas,b);return;}
        if(orbit){drawOrbit(canvas,b);return;}
        if(sideA){drawSideA(canvas,b);return;}
        if(pulse!=null){drawPulse(canvas,b);return;}
        int previous=paint.getColor();
        int alpha=paint.getAlpha();
        paint.setColor((raml ? 0x00f3d5af : 0x00030812)|(alpha<<24));
        canvas.drawRect(b,paint);
        paint.setColor(previous);
        if(art==null)return;
        int w=art.getWidth(),h=art.getHeight();
        if (raml) {
            float ratio = b.width() / (float)b.height();
            int cw = Math.min(w, Math.round(h * ratio)), ch = Math.min(h, Math.round(w / ratio));
            int x = (w-cw)/2, y = (h-ch)/2;
            source.set(x,y,x+cw,y+ch);dest.set(b);
            canvas.drawBitmap(art,source,dest,paint);
        } else if(b.width()>=b.height()){
            source.set(0,0,w,h);dest.set(b);
            canvas.drawBitmap(art,source,dest,paint);
        }else{
            int inset=Math.round(w*.16f);
            source.set(inset,0,w-inset,Math.round(h*.28f));
            dest.set(b.left,b.top+b.height()*.035f,b.right,b.top+b.height()*.257f);
            canvas.drawBitmap(art,source,dest,paint);
            source.set(0,Math.round(h*.82f),w,h);
            dest.set(b.left,b.top+b.height()*.90f,b.right,b.bottom);
            canvas.drawBitmap(art,source,dest,paint);
        }
    }
    private void drawGoldRoad(Canvas c,Rect b){
        float w=b.width(),h=b.height();
        boolean wide=w>h;
        c.save();c.translate(b.left,b.top);
        paint.setColor(0xff05101d);c.drawRect(0,0,w,h,paint);
        if(art!=null){
            float top=wide?0:h*.18f, bot=wide?h:h*.449f;
            source.set(0,0,art.getWidth(),art.getHeight());
            dest.set(0,top,w,bot);
            c.drawBitmap(art,source,dest,paint);
            paint.setShader(new android.graphics.LinearGradient(0,top,0,bot,
                    new int[]{0xb706121d,0x00061120,0x00061120,0xff07101c},
                    new float[]{0,.23f,.62f,1},android.graphics.Shader.TileMode.CLAMP));
            c.drawRect(dest,paint);paint.setShader(null);
        }
        float py=h*(wide?.737f:.659f);
        float f=Math.min(w,h)*(wide?.027f:.023f);
        paint.setColor(0xfff4d9a2);paint.setTypeface(android.graphics.Typeface.create("sans-serif-medium",0));
        paint.setTextAlign(Paint.Align.CENTER);paint.setTextSize(f);
        float text=paint.measureText(favorites)/2+f;
        float center=wide?w*.56f:w*.5f;
        paint.setStrokeWidth(Math.max(1,f*.075f));
        c.drawLine(w*(wide?.18f:.05f),py-f*.3f,center-text,py-f*.3f,paint);
        c.drawLine(center+text,py-f*.3f,w*.95f,py-f*.3f,paint);
        c.drawText(favorites,center,py,paint);c.restore();
    }

    private void drawOrbit(Canvas c,Rect b){
        float w=b.width(),h=b.height(),m=Math.min(w,h);
        c.save();c.translate(b.left,b.top);
        paint.setShader(new android.graphics.LinearGradient(0,0,w,h,0xff202426,0xff0e1013,android.graphics.Shader.TileMode.CLAMP));
        c.drawRect(0,0,w,h,paint);paint.setShader(null);
        float x=w*.51f,y=h*(w>h?.56f:.44f);
        paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(Math.max(.72f,m*.001f));
        for(int i=0;i<4;i++){float r=m*(.25f+i*.15f);paint.setColor(i==2?0x35aaba52:0x24a4af72);c.drawCircle(x,y,r,paint);}
        paint.setStyle(Paint.Style.FILL);paint.setColor(0xbbddf45a);
        for(int i=0;i<3;i++){double a=Math.toRadians(-61+i*96);float r=m*(.4f+i*.15f);
            c.drawCircle(x+(float)Math.cos(a)*r,y+(float)Math.sin(a)*r,Math.max(1,m*.004f),paint);}
        c.restore();
    }

    private void drawSideA(Canvas c,Rect b){
        c.save();c.translate(b.left,b.top);
        float w=b.width(),h=b.height();
        paint.setShader(new android.graphics.LinearGradient(0,0,0,h,0xffe5d3b5,0xffab9878,android.graphics.Shader.TileMode.CLAMP));
        c.drawRect(0,0,w,h,paint);paint.setShader(null);
        paint.setStrokeWidth(Math.max(.52f,h/1000));
        for(int i=0;i<83;i++){
            float y=h*(i+1)/84f;paint.setColor(i%4==0?0x1cffffff:0x0d443a27);c.drawLine(0,y,w,y,paint);
        }
        paint.setColor(0x624e4028);paint.setStrokeWidth(Math.max(.75f,h*.002f));c.drawLine(w*.02f,h*.082f,w*.98f,h*.082f,paint);
        c.restore();
    }

    private void drawPulse(Canvas c,Rect b){
        c.save();c.translate(b.left,b.top);c.scale(b.width()/100f,b.height()/100f);
        paint.setShader(new android.graphics.LinearGradient(0,0,82,99,pulse.backdrop,
                pulse.background,android.graphics.Shader.TileMode.CLAMP));
        c.drawRect(0,0,100,100,paint);paint.setShader(null);
        fold.reset();fold.moveTo(-2,24);
        fold.cubicTo(25,5,51,24,102,12);
        paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(.55f);paint.setColor(pulse.rim);
        c.drawPath(fold,paint);paint.setStyle(Paint.Style.FILL);
        c.restore();
    }

    private void drawLine(Canvas c,Rect b){
        c.save();c.translate(b.left,b.top);c.scale(b.width()/100f,b.height()/100f);
        paint.setShader(new android.graphics.LinearGradient(5,7,89,98,0xfff8f9fd,0xffcfdeee,android.graphics.Shader.TileMode.CLAMP));
        c.drawRect(0,0,100,100,paint);paint.setShader(null);
        facet(c,0x65b4cbe3,-6,86,74,-4,100,-4,20,96);
        facet(c,0x88f6fbff,-10,94,100,36,100,53,12,100);
        facet(c,0x66a3bedc,45,100,100,68,100,100,20,100);
        facet(c,0x64ffffff,1,82,69,1,72,0,6,94);
        facet(c,0x38ffffff,20,100,100,64,100,76,24,100);
        if(b.width()>=b.height()){
            paint.setColor(0x9bd3e5f7);
            c.drawRoundRect(1.4f,42.9f,98.6f,78.5f,11,18,paint);
            paint.setColor(0x80ffffff);paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(.24f);
            c.drawRoundRect(1.4f,42.9f,98.6f,78.5f,11,18,paint);paint.setStyle(Paint.Style.FILL);
        }
        c.restore();
    }

    private void facet(Canvas c,int color,float x,float y,float... points){
        fold.reset();fold.moveTo(x,y);
        for(int i=0;i<points.length;i+=2)fold.lineTo(points[i],points[i+1]);
        fold.close();paint.setColor(color);c.drawPath(fold,paint);
    }

    @Override public void setAlpha(int a){paint.setAlpha(a);invalidateSelf();}
    @Override public void setColorFilter(ColorFilter filter){paint.setColorFilter(filter);invalidateSelf();}
    @Override public int getOpacity(){return PixelFormat.TRANSLUCENT;}
}
