package com.altabloh.app;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import android.content.*;
import android.app.*;
import java.io.*;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35)
public class TripServiceTest {
 @Before public void prepare(){Application app=RuntimeEnvironment.getApplication();Shadows.shadowOf(app).grantPermissions(android.Manifest.permission.ACCESS_FINE_LOCATION,android.Manifest.permission.POST_NOTIFICATIONS);for(File file:TablohTripService.directory(app).listFiles())file.delete();}
 @Test public void pausedAndFinishedTripsRetainVehicleAndHistory()throws Exception{
  Application app=RuntimeEnvironment.getApplication();Intent start=new Intent(app,TablohTripService.class).setAction("start").putExtra("vehicleId","car-a").putExtra("vehicleLabel","Test vehicle").putExtra("background",true);
  org.robolectric.android.controller.ServiceController<TablohTripService> controller=Robolectric.buildService(TablohTripService.class,start).create();TablohTripService service=controller.get();
  service.onStartCommand(start,0,1);assertEquals("running",TablohTripService.read(app).getString("phase"));
  service.onStartCommand(new Intent().setAction("pause"),0,2);assertEquals("paused",TablohTripService.read(app).getString("phase"));
  service.onStartCommand(new Intent().setAction("resume"),0,3);assertEquals("car-a",TablohTripService.read(app).getString("vehicleId"));
  service.onStartCommand(new Intent().setAction("finish"),0,4);assertEquals("finished",TablohTripService.read(app).getString("phase"));assertEquals(1,TablohTripService.history(app).length());controller.destroy();
 }
 @Test public void secondStartCannotReplaceAnActiveVehiclesRecord()throws Exception{
  Application app=RuntimeEnvironment.getApplication();Intent start=new Intent(app,TablohTripService.class).setAction("start").putExtra("vehicleId","car-a");
  org.robolectric.android.controller.ServiceController<TablohTripService> controller=Robolectric.buildService(TablohTripService.class,start).create();TablohTripService service=controller.get();service.onStartCommand(start,0,1);
  service.onStartCommand(new Intent(app,TablohTripService.class).setAction("start").putExtra("vehicleId","car-b"),0,2);
  assertEquals("car-a",TablohTripService.read(app).getString("vehicleId"));assertEquals("running",TablohTripService.read(app).getString("phase"));controller.destroy();
 }
 @Test public void stopsCountInDurationButJitterAndPausesDoNotAddDistance()throws Exception{
  Application app=RuntimeEnvironment.getApplication();Intent start=new Intent(app,TablohTripService.class).setAction("start").putExtra("vehicleId","car-a");
  org.robolectric.android.controller.ServiceController<TablohTripService> controller=Robolectric.buildService(TablohTripService.class,start).create();TablohTripService service=controller.get();service.onStartCommand(start,0,1);
  android.location.Location point=new android.location.Location("gps");point.setLatitude(30);point.setLongitude(31);point.setAccuracy(5);point.setTime(System.currentTimeMillis());point.setElapsedRealtimeNanos(android.os.SystemClock.elapsedRealtimeNanos());service.onLocationChanged(point);
  org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofSeconds(20));
  android.location.Location stopped=new android.location.Location(point);stopped.setTime(System.currentTimeMillis());stopped.setElapsedRealtimeNanos(android.os.SystemClock.elapsedRealtimeNanos());service.onLocationChanged(stopped);
  assertTrue(TablohTripService.read(app).getLong("durationMs")>=20000);assertEquals(0,TablohTripService.read(app).getDouble("distanceM"),0.01);
  service.onStartCommand(new Intent().setAction("pause"),0,2);long duration=TablohTripService.read(app).getLong("durationMs");
  org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofSeconds(60));service.onStartCommand(new Intent().setAction("resume"),0,3);
  assertEquals(duration,TablohTripService.read(app).getLong("durationMs"));controller.destroy();
 }
 @Test public void routePointsAreAppendedSeparatelyAndAvailableAfterFinishing()throws Exception{
  Application app=RuntimeEnvironment.getApplication();Intent start=new Intent(app,TablohTripService.class).setAction("start").putExtra("vehicleId","car-a").putExtra("recordRoute",true);
  org.robolectric.android.controller.ServiceController<TablohTripService> controller=Robolectric.buildService(TablohTripService.class,start).create();TablohTripService service=controller.get();service.onStartCommand(start,0,1);
  android.location.Location point=new android.location.Location("gps");point.setLatitude(30);point.setLongitude(31);point.setAccuracy(5);point.setTime(System.currentTimeMillis());point.setElapsedRealtimeNanos(android.os.SystemClock.elapsedRealtimeNanos());service.onLocationChanged(point);
  org.json.JSONObject active=TablohTripService.read(app);assertEquals(1,active.getInt("pointCount"));assertFalse(active.has("points"));
  service.onStartCommand(new Intent().setAction("finish"),0,2);org.json.JSONObject trip=TablohTripService.fullTrip(app,active.getString("id"));assertEquals(1,trip.getJSONArray("points").length());assertEquals(30,trip.getJSONArray("points").getJSONObject(0).getDouble("lat"),0.0001);controller.destroy();
 }
 @Test public void interruptedPartialPointIsQuarantinedWithoutDeletingTheOriginalBytes()throws Exception{
  Application app=RuntimeEnvironment.getApplication();Intent start=new Intent(app,TablohTripService.class).setAction("start").putExtra("vehicleId","car-a").putExtra("recordRoute",true);
  org.robolectric.android.controller.ServiceController<TablohTripService> first=Robolectric.buildService(TablohTripService.class,start).create();first.get().onStartCommand(start,0,1);
  android.location.Location point=new android.location.Location("gps");point.setLatitude(30);point.setLongitude(31);point.setAccuracy(5);point.setTime(System.currentTimeMillis());point.setElapsedRealtimeNanos(android.os.SystemClock.elapsedRealtimeNanos());first.get().onLocationChanged(point);
  String id=TablohTripService.read(app).getString("id");first.destroy();
  File journal=new File(TablohTripService.directory(app),"points-"+id+".ndjson");try(FileOutputStream out=new FileOutputStream(journal,true)){out.write("{broken".getBytes(java.nio.charset.StandardCharsets.UTF_8));}
  Intent resume=new Intent(app,TablohTripService.class).setAction("resume");org.robolectric.android.controller.ServiceController<TablohTripService> second=Robolectric.buildService(TablohTripService.class,resume).create();second.get().onStartCommand(resume,0,2);
  org.json.JSONObject restored=TablohTripService.read(app);assertTrue(restored.getBoolean("routeRecovered"));assertEquals(1,restored.getInt("pointCount"));assertTrue(TablohTripService.directory(app).listFiles((d,n)->n.contains(".recovery-")).length>0);
  second.get().onStartCommand(new Intent().setAction("finish"),0,3);assertEquals(1,TablohTripService.fullTrip(app,id).getJSONArray("points").length());second.destroy();
 }
}
