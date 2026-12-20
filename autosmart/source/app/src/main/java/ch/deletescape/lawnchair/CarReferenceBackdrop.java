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
    private final boolean line;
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
        pulse=CarEditionLayout.PULSE.equals(theme)?CarPulsePalette.at(palette):null;
        art=line||pulse!=null?null:BitmapFactory.decodeResource(resources, raml ? R.drawable.car_raml_dunes : R.drawable.car_mountain);
    }

    @Override public void draw(Canvas canvas) {
        Rect b=getBounds();
        if(b.isEmpty())return;
        if(line){drawLine(canvas,b);return;}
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
