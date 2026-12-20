package ch.deletescape.lawnchair.widget.car;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.location.*;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.*;
import android.os.*;
import android.view.KeyEvent;
import java.net.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;
import ch.deletescape.lawnchair.R;
import ch.deletescape.lawnchair.notification.NotificationListener;

/** Shared foreground-only GPS, media and on-demand online services. No simulated telemetry. */
public final class CarData implements LocationListener {
    public static final int LOCATION_REQUEST=797;
    private static CarData instance;
    public static synchronized CarData get(Context c) {
        if(instance==null)instance=new CarData(c.getApplicationContext());
        return instance;
    }
    final Context context;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final Set<Runnable> listeners=new HashSet<>();
    private final ExecutorService network=Executors.newFixedThreadPool(2);
    private final LocationManager locations;
    private boolean active;
    Location location;
    double tripKm=0;
    String title="",artist="";
    Bitmap artwork;
    boolean playing;
    float progress=-1;
    private MediaController controller;
    String city="",weather="",temperature="";
    int weatherCode=-1;
    boolean weatherBusy,weatherError;
    long weatherTime;
    List<double[]> route=Collections.emptyList();
    String destination="",routeStatus="";
    private int routeGeneration,weatherGeneration;
    private CarData(Context c){
        context=c;locations=(LocationManager)c.getSystemService(Context.LOCATION_SERVICE);
        city=c.getSharedPreferences("autosmart_car_data",0).getString("city","");
    }
    void add(Runnable r){listeners.add(r);}
    void remove(Runnable r){listeners.remove(r);}
    void changed(){for(Runnable r:new ArrayList<>(listeners))r.run();}
    private final Runnable tick=new Runnable(){public void run(){
        if(!active)return;
        refreshMedia();
        if(!city.isEmpty()&&!weatherBusy&&System.currentTimeMillis()-weatherTime>30*60*1000L)loadWeather(city);
        changed();handler.postDelayed(this,2000);
    }};
    public void start(){
        stop();active=true;
        if(locations!=null&&allowed()){
            try{
                if(androidx.core.content.ContextCompat.checkSelfPermission(context,Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED){
                    locations.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000,0,this,Looper.getMainLooper());
                }
            }catch(RuntimeException ignored){}
            try{locations.requestLocationUpdates(LocationManager.NETWORK_PROVIDER,5000,5,this,Looper.getMainLooper());}
            catch(RuntimeException ignored){}
        }
        handler.post(tick);
    }
    public void stop(){active=false;handler.removeCallbacks(tick);if(locations!=null)try{locations.removeUpdates(this);}catch(RuntimeException ignored){}}
    boolean allowed(){return androidx.core.content.ContextCompat.checkSelfPermission(context,Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||
            androidx.core.content.ContextCompat.checkSelfPermission(context,Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;}
    void requestLocation(Activity a){
        if(!allowed())androidx.core.app.ActivityCompat.requestPermissions(a,new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION_REQUEST);
        else if(!validLocation())try{a.startActivity(new Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS));}catch(RuntimeException ignored){}
    }
    boolean validLocation(){return location!=null&&SystemClock.elapsedRealtimeNanos()-location.getElapsedRealtimeNanos()<30_000_000_000L;}
    @Override public void onLocationChanged(Location fix){
        if(!active)return;
        if(validLocation()&&LocationManager.GPS_PROVIDER.equals(location.getProvider())
                && !LocationManager.GPS_PROVIDER.equals(fix.getProvider()))return;
        if(validLocation()&&fix.hasAccuracy()&&fix.getAccuracy()<35&&location.hasAccuracy()&&location.getAccuracy()<35){
            float distance=location.distanceTo(fix);
            if(distance>Math.max(5,(location.getAccuracy()+fix.getAccuracy())/2)&&distance<500)tripKm+=distance/1000.0;
        }
        location=fix;changed();
    }
    @Override public void onProviderEnabled(String p){}
    @Override public void onProviderDisabled(String p){if(location!=null&&p.equals(location.getProvider()))location=null;changed();}
    @Override public void onStatusChanged(String p,int s,Bundle b){}
    private void refreshMedia(){
        controller=null;
        try{
            MediaSessionManager manager=(MediaSessionManager)context.getSystemService(Context.MEDIA_SESSION_SERVICE);
            if(manager!=null){
                List<MediaController> sessions=manager.getActiveSessions(new ComponentName(context,NotificationListener.class));
                for(MediaController session:sessions){
                    if(controller==null)controller=session;
                    PlaybackState state=session.getPlaybackState();
                    if(state!=null&&state.getState()==PlaybackState.STATE_PLAYING){controller=session;break;}
                }
            }
        }catch(RuntimeException ignored){}
        if(controller==null){title="";artist="";artwork=null;playing=false;progress=-1;return;}
        MediaMetadata md=controller.getMetadata();
        title=md==null?"":safe(md.getString(MediaMetadata.METADATA_KEY_TITLE));
        artist=md==null?"":safe(md.getString(MediaMetadata.METADATA_KEY_ARTIST));
        artwork=md==null?null:md.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
        if(artwork==null&&md!=null)artwork=md.getBitmap(MediaMetadata.METADATA_KEY_ART);
        PlaybackState st=controller.getPlaybackState();
        playing=st!=null&&st.getState()==PlaybackState.STATE_PLAYING;
        long duration=md==null?0:md.getLong(MediaMetadata.METADATA_KEY_DURATION);
        long position=st==null?-1:st.getPosition();
        if(playing&&position>=0&&st.getLastPositionUpdateTime()>0)
            position+=(long)((SystemClock.elapsedRealtime()-st.getLastPositionUpdateTime())*st.getPlaybackSpeed());
        progress=duration>0&&position>=0?Math.min(1f,position/(float)duration):-1;
    }
    private static String safe(String s){return s==null?"":s;}
    void media(int key){
        if(controller!=null)try{
            MediaController.TransportControls t=controller.getTransportControls();
            if(key==KeyEvent.KEYCODE_MEDIA_NEXT)t.skipToNext();
            else if(key==KeyEvent.KEYCODE_MEDIA_PREVIOUS)t.skipToPrevious();
            else if(playing)t.pause();else t.play();
            return;
        }catch(RuntimeException ignored){}
        AudioManager audio=(AudioManager)context.getSystemService(Context.AUDIO_SERVICE);
        if(audio!=null)try{audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN,key));audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP,key));}
        catch(RuntimeException ignored){}
    }
    void setCity(String value){city=value.trim();weather="";temperature="";weatherTime=0;weatherBusy=false;weatherGeneration++;
        context.getSharedPreferences("autosmart_car_data",0).edit().putString("city",city).apply();
        if(!city.isEmpty())loadWeather(city);changed();}
    private void loadWeather(String query){
        weatherBusy=true;weatherTime=System.currentTimeMillis();final int generation=++weatherGeneration;
        network.execute(()->{
            String temp="",condition="";int code=-1;boolean failure=false;
            try{
                JSONObject geo=json("https://geocoding-api.open-meteo.com/v1/search?count=1&name="+encode(query));
                JSONObject place=geo.getJSONArray("results").getJSONObject(0);
                JSONObject current=json("https://api.open-meteo.com/v1/forecast?latitude="+place.getDouble("latitude")+"&longitude="+place.getDouble("longitude")+"&current=temperature_2m,weather_code").getJSONObject("current");
                temp=Math.round(current.getDouble("temperature_2m"))+"°C";code=current.getInt("weather_code");
                condition=context.getString(code==0?R.string.car_condition_clear:code<=3?R.string.car_condition_clouds:code<=48?R.string.car_condition_fog:code<=67?R.string.car_condition_rain:code<=77?R.string.car_condition_snow:code<=82?R.string.car_condition_showers:R.string.car_condition_storm);
            }catch(Exception e){failure=true;}
            final String t=temp,c=condition;final int w=code;final boolean error=failure;
            handler.post(()->{if(generation!=weatherGeneration)return;temperature=t;weather=c;weatherCode=w;weatherBusy=false;weatherError=error;changed();});
        });
    }
    void clearRoute(){routeGeneration++;route=Collections.emptyList();destination="";routeStatus="";changed();}
    void searchRoute(String query){
        if(!validLocation()){routeStatus=context.getString(R.string.car_location_required);changed();return;}
        final Location start=new Location(location);final int generation=++routeGeneration;
        routeStatus=context.getString(R.string.car_route_loading);changed();
        network.execute(()->{
            List<double[]> points=new ArrayList<>();String name=query;
            try{
                JSONObject feature=json("https://photon.komoot.io/api/?limit=1&q="+encode(query)+"&lat="+start.getLatitude()+"&lon="+start.getLongitude()).getJSONArray("features").getJSONObject(0);
                JSONArray target=feature.getJSONObject("geometry").getJSONArray("coordinates");
                name=feature.getJSONObject("properties").optString("name",query);
                JSONObject result=json("https://router.project-osrm.org/route/v1/driving/"+start.getLongitude()+","+start.getLatitude()+";"+target.getDouble(0)+","+target.getDouble(1)+"?overview=full&geometries=geojson");
                JSONArray coords=result.getJSONArray("routes").getJSONObject(0).getJSONObject("geometry").getJSONArray("coordinates");
                for(int i=0;i<coords.length()&&i<30000;i++){JSONArray p=coords.getJSONArray(i);points.add(new double[]{p.getDouble(1),p.getDouble(0)});}
            }catch(Exception ignored){}
            final String label=name;
            handler.post(()->{if(generation!=routeGeneration)return;route=points;destination=points.isEmpty()?"":label;
                routeStatus=points.isEmpty()?context.getString(R.string.car_route_failed):"";changed();});
        });
    }
    static String encode(String s)throws Exception{return URLEncoder.encode(s,"UTF-8");}
    static JSONObject json(String url)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setConnectTimeout(8000);c.setReadTimeout(10000);c.setRequestProperty("User-Agent","AutoSmart-CarEdition/1.4");
        try(InputStream stream=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] b=new byte[4096];int n;while((n=stream.read(b))!=-1){out.write(b,0,n);if(out.size()>4_000_000)throw new IOException("response too large");}
            return new JSONObject(out.toString("UTF-8"));
        }finally{c.disconnect();}
    }
}
