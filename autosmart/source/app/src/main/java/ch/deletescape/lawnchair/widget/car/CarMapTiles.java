package ch.deletescape.lawnchair.widget.car;

import android.content.Context;
import android.graphics.*;
import android.os.*;
import android.util.LruCache;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;

/** Lazily fetches only visible map tiles; bounded cache and no bulk/offline prefetch. */
final class CarMapTiles {
    private static final LruCache<String,Bitmap> CACHE=new LruCache<String,Bitmap>(12*1024*1024){
        @Override protected int sizeOf(String k,Bitmap b){return b.getByteCount();}
    };
    private static final Set<String> PENDING=new HashSet<>();
    private static final Map<String,Long> FAILURES=new HashMap<>();
    private static final ExecutorService IO=Executors.newFixedThreadPool(2);
    private final Context context;
    private final Runnable refresh;
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final ColorMatrixColorFilter tint=new ColorMatrixColorFilter(new float[]{
        -.20f,-.25f,-.10f,0,82, -.14f,-.21f,-.10f,0,97, -.08f,-.14f,-.12f,0,123, 0,0,0,1,0});
    int zoom=14;
    double lat=30.0444,lon=31.2357;
    boolean follow=true;
    CarMapTiles(Context c,Runnable r){context=c.getApplicationContext();refresh=r;}
    static double worldX(double lon,int zoom){return (lon+180)/360*Math.scalb(256d,zoom);}
    static double worldY(double lat,int zoom){double s=Math.sin(Math.toRadians(Math.max(-85.05,Math.min(85.05,lat))));
        return (.5-Math.log((1+s)/(1-s))/(4*Math.PI))*Math.scalb(256d,zoom);}
    void pan(float dx,float dy,float scale){
        follow=false;double size=Math.scalb(256d,zoom),x=worldX(lon,zoom)-dx/scale,y=worldY(lat,zoom)-dy/scale;
        lon=((x/size*360+180)%360+360)%360-180;lat=Math.toDegrees(Math.atan(Math.sinh(Math.PI*(1-2*Math.max(0,Math.min(size,y))/size))));
    }
    int draw(Canvas canvas,RectF area,CarData data,float scale){
        int loaded=0;
        if(follow&&data.validLocation()){lat=data.location.getLatitude();lon=data.location.getLongitude();}
        double cx=worldX(lon,zoom),cy=worldY(lat,zoom);float tx=area.centerX(),ty=area.centerY();
        scale=Math.max(.5f,Math.min(2f,scale));
        canvas.save();canvas.clipRect(area);
        paint.setColor(0xff101e2e);canvas.drawRect(area,paint);
        int x0=(int)Math.floor((cx-area.width()/2/scale)/256),x1=(int)Math.floor((cx+area.width()/2/scale)/256);
        int y0=(int)Math.floor((cy-area.height()/2/scale)/256),y1=(int)Math.floor((cy+area.height()/2/scale)/256);
        int count=1<<zoom;
        paint.setColorFilter(tint);
        for(int x=x0;x<=x1;x++)for(int y=y0;y<=y1;y++){
            if(y<0||y>=count)continue;
            String key=zoom+"/"+((x%count+count)%count)+"/"+y;
            Bitmap b=CACHE.get(key);
            float left=tx+(float)((x*256-cx)*scale),top=ty+(float)((y*256-cy)*scale);
            if(b!=null){loaded++;canvas.drawBitmap(b,null,new RectF(left,top,left+256*scale+.5f,top+256*scale+.5f),paint);}
            else fetch(key);
        }
        paint.setColorFilter(null);
        if(data.route.size()>1){
            Path path=new Path();boolean first=true;
            for(double[] p:data.route){float x=tx+(float)((worldX(p[1],zoom)-cx)*scale),y=ty+(float)((worldY(p[0],zoom)-cy)*scale);
                if(first){path.moveTo(x,y);first=false;}else path.lineTo(x,y);}
            paint.setStyle(Paint.Style.STROKE);paint.setStrokeJoin(Paint.Join.ROUND);paint.setStrokeWidth(7*scale);paint.setColor(0xff0b365f);canvas.drawPath(path,paint);
            paint.setStrokeWidth(4*scale);paint.setColor(0xff35b8ff);canvas.drawPath(path,paint);paint.setStyle(Paint.Style.FILL);
        }
        if(data.validLocation()){
            float x=tx+(float)((worldX(data.location.getLongitude(),zoom)-cx)*scale),y=ty+(float)((worldY(data.location.getLatitude(),zoom)-cy)*scale);
            paint.setColor(0x6647bfff);canvas.drawCircle(x,y,12*scale,paint);paint.setColor(Color.WHITE);canvas.drawCircle(x,y,6*scale,paint);paint.setColor(0xff159fff);canvas.drawCircle(x,y,4*scale,paint);
        }
        canvas.restore();return loaded;
    }
    private void fetch(String key){
        synchronized(PENDING){
            Long failed=FAILURES.get(key);
            if(PENDING.size()>=20||PENDING.contains(key)||(failed!=null&&SystemClock.elapsedRealtime()-failed<60_000))return;
            PENDING.add(key);
        }
        IO.execute(()->{
            Bitmap image=null;File folder=new File(context.getCacheDir(),"autosmart-map");File file=new File(folder,key.replace('/','_')+".png");
            try{
                if(file.exists()&&System.currentTimeMillis()-file.lastModified()<7*86400000L)image=BitmapFactory.decodeFile(file.getPath());
                if(image==null){
                    HttpURLConnection connection=(HttpURLConnection)new URL("https://tile.openstreetmap.org/"+key+".png").openConnection();
                    connection.setConnectTimeout(7000);connection.setReadTimeout(8000);connection.setRequestProperty("User-Agent","AutoSmart-CarEdition/1.4 (Android launcher)");
                    try(InputStream in=connection.getInputStream()){image=BitmapFactory.decodeStream(in);}finally{connection.disconnect();}
                    if(image!=null){folder.mkdirs();try(FileOutputStream out=new FileOutputStream(file)){image.compress(Bitmap.CompressFormat.PNG,100,out);}
                        File[] files=folder.listFiles();if(files!=null&&files.length>250){Arrays.sort(files,(a,b)->Long.compare(a.lastModified(),b.lastModified()));for(int i=0;i<files.length-200;i++)files[i].delete();}}
                }
            }catch(Exception ignored){}
            synchronized(PENDING){PENDING.remove(key);if(image==null){if(FAILURES.size()>200)FAILURES.clear();FAILURES.put(key,SystemClock.elapsedRealtime());}}
            if(image!=null)CACHE.put(key,image);
            handler.post(refresh);
        });
    }
}
