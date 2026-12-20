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
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
    private final Rect source=new Rect();
    private final RectF dest=new RectF();

    public CarReferenceBackdrop(Resources resources) {
        this(resources, false);
    }

    public CarReferenceBackdrop(Resources resources, boolean raml) {
        this.raml = raml;
        art = BitmapFactory.decodeResource(resources, raml ? R.drawable.car_raml_dunes : R.drawable.car_mountain);
    }

    @Override public void draw(Canvas canvas) {
        Rect b=getBounds();
        if(b.isEmpty())return;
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
    @Override public void setAlpha(int a){paint.setAlpha(a);invalidateSelf();}
    @Override public void setColorFilter(ColorFilter filter){paint.setColorFilter(filter);invalidateSelf();}
    @Override public int getOpacity(){return PixelFormat.TRANSLUCENT;}
}
