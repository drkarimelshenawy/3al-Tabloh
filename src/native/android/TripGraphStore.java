package com.altabloh.app;

import android.content.Context;
import com.valhalla.valhalla.Valhalla;
import org.json.*;
import java.io.*;
import java.net.URL;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;

/** A connected regional graph; independent of basemap and search indexes. */
final class TripGraphStore {
    final String id,name;
    final File directory;
    final TripDataInstaller.Spec spec;
    final JSONArray governorates;
    final List<JSONObject> probes=new ArrayList<>();
    private final Context context;
    TripGraphStore(Context context,JSONObject m)throws Exception{
        this.context=context.getApplicationContext();
        id=m.getString("id");name=m.getString("name");governorates=m.getJSONArray("governorates");
        if(!"tabloh-routing-graph/1".equals(m.getString("schema"))||!"ODbL-1.0".equals(m.getString("license"))
                ||name.isEmpty()||name.length()>1000||m.getInt("graphTiles")<1||!m.getString("sourceSha256").matches("[a-f0-9]{64}")
                ||governorates.length()<1||governorates.length()>27)throw new IOException("invalid-graph-manifest");
        Set<String> codes=new HashSet<>();
        Set<String> valid=new HashSet<>(Arrays.asList("sin js asn ba mt wad alx is suz gh fym bns mn ast shg kn lx gz mnf bh c kb dk dt kfs pts shr".split(" ")));
        for(int i=0;i<governorates.length();i++){
            String code=governorates.getString(i);
            if(!code.startsWith("eg-")||!valid.contains(code.substring(3))||!codes.add(code))throw new IOException("invalid-graph-governorates");
        }
        JSONObject g=m.getJSONObject("graph");JSONArray chunks=m.getJSONArray("chunks");
        if(!"routing.tar.gz".equals(g.getString("name"))||chunks.length()>2048)throw new IOException("invalid-graph-format");
        List<TripDataInstaller.Part> parts=new ArrayList<>();
        for(int i=0;i<chunks.length();i++){
            JSONObject p=chunks.getJSONObject(i);
            if(!"routing.tar.gz".equals(p.getString("source"))||!String.format(Locale.ROOT,"routing.tar.gz.%04d",i).equals(p.getString("file")))throw new IOException("invalid-graph-part-order");
            parts.add(new TripDataInstaller.Part(p.getString("file"),p.getInt("bytes"),p.getString("sha256")));
        }
        spec=new TripDataInstaller.Spec(id,"routing.tar.gz","routing.tar",g.getLong("bytes"),g.getString("sha256"),g.getLong("installedBytes"),g.getString("installedSha256"),parts);
        JSONArray checks=m.getJSONArray("hostProbes");
        if(checks.length()==0||checks.length()>1000)throw new IOException("invalid-graph-probes");
        JSONObject auto=null,moto=null,multi=null;
        for(int i=0;i<checks.length();i++){
            JSONObject p=checks.getJSONObject(i);String mode=p.getString("costing");JSONArray points=p.getJSONArray("points");
            if((!"auto".equals(mode)&&!"motorcycle".equals(mode))||points.length()<2||points.length()>12||p.getInt("legs")!=points.length()-1)throw new IOException("invalid-graph-probe");
            for(int j=0;j<points.length();j++)point(points.getJSONArray(j));
            probes.add(p);
            if(auto==null&&"auto".equals(mode))auto=p;
            if(moto==null&&"motorcycle".equals(mode))moto=p;
            if(multi==null&&points.length()>2)multi=p;
        }
        if(auto==null||moto==null||multi==null)throw new IOException("missing-graph-probes");
        // Validate every accepted host probe on the actual Android engine at installation.
        // New regional manifests are capped at 100 by the provisioning tool.
        File root=new File(this.context.getNoBackupFilesDir(),"navigation-graphs");directory=new File(root,id);
        if(!directory.getCanonicalFile().equals(new File(root.getCanonicalFile(),id)))throw new IOException("invalid-graph-path");
    }
    File archive(){return new File(directory,spec.installed);}
    boolean installed(){File f=archive();return f.isFile()&&f.length()==spec.expanded;}
    JSONObject info()throws JSONException{
        boolean ready=installed();
        return new JSONObject().put("id",id).put("name",name).put("governorates",governorates).put("bytes",spec.bytes)
            .put("installedBytes",spec.expanded).put("received",ready?spec.bytes:Math.min(spec.bytes,new File(directory,spec.compressed+".partial").length())).put("installed",ready);
    }
    void install(AtomicBoolean paused,boolean wifiOnly,TripDataInstaller.Validator validate)throws Exception{
        URL base=new URL(TripPackageStore.asset(context,"tabloh-trip/maps-endpoint.txt").trim());
        TripDataInstaller.install(spec,base,directory,paused,u->TripPackageStore.connect(context,u,wifiOnly),validate);
    }
    void remove()throws IOException{
        for(String name:new String[]{spec.installed,spec.compressed+".partial",spec.installed+".partial"}){
            File f=TripDataInstaller.checkedFile(directory,name);if(f.exists()&&!f.delete())throw new IOException("graph-remove-failed");
        }
        directory.delete();
    }
    private static double[] point(JSONArray a)throws Exception{
        if(a.length()!=2)throw new IOException("invalid-graph-point");
        double x=a.getDouble(0),y=a.getDouble(1);
        if(!Double.isFinite(x)||!Double.isFinite(y)||x<24||x>37.5||y<21.5||y>33)throw new IOException("invalid-graph-point");
        return new double[]{x,y};
    }
    static String request(JSONObject probe)throws Exception{
        JSONArray points=probe.getJSONArray("points"),locations=new JSONArray();
        for(int i=0;i<points.length();i++){double[] p=point(points.getJSONArray(i));locations.put(new JSONObject().put("lon",p[0]).put("lat",p[1]));}
        return new JSONObject().put("locations",locations).put("costing",probe.getString("costing")).put("alternates",0).put("format","osrm").put("shape_format","geojson").put("directions_type","maneuvers").toString();
    }
    private static boolean near(JSONArray a,JSONArray b)throws Exception{
        double[] p=point(a),q=point(b);return TripSearchQuery.distance(p[0],p[1],q[0],q[1])<=300;
    }
    static void validateProbe(JSONObject response,JSONObject probe)throws Exception{
        if(!"Ok".equals(response.optString("code")))throw new IOException("graph-native-probe-failed");
        JSONObject route=response.getJSONArray("routes").getJSONObject(0);
        JSONArray points=probe.getJSONArray("points"),legs=route.getJSONArray("legs");
        double distance=route.getDouble("distance"),duration=route.getDouble("duration");
        if(legs.length()!=points.length()-1||!Double.isFinite(distance)||!Double.isFinite(duration)||distance<=0||duration<=0)throw new IOException("graph-native-probe-failed");
        for(int i=0;i<legs.length();i++){
            JSONArray steps=legs.getJSONObject(i).getJSONArray("steps");
            if(steps.length()==0||!near(steps.getJSONObject(0).getJSONObject("maneuver").getJSONArray("location"),points.getJSONArray(i))
                ||!near(steps.getJSONObject(steps.length()-1).getJSONObject("maneuver").getJSONArray("location"),points.getJSONArray(i+1)))throw new IOException("graph-native-probe-endpoint");
        }
    }
    static Valhalla openEngine(Context context,File directory,File archive) throws Exception {
        JSONObject config;
        try (InputStream in = Valhalla.class.getResourceAsStream("/com/valhalla/valhalla/default.json");
             ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            if (in == null) throw new IOException("missing-engine-defaults");
            byte[] buffer = new byte[8192];
            for (int n; (n = in.read(buffer)) != -1;) bytes.write(buffer, 0, n);
            config = new JSONObject(bytes.toString("UTF-8"));
        }
        JSONObject graph = config.getJSONObject("mjolnir");
        graph.put("tile_dir",directory.getAbsolutePath());
        graph.put("tile_extract",archive.getAbsolutePath());
        graph.put("max_cache_size", 64000000).put("use_lru_mem_cache", true).put("lru_mem_cache_hard_control", true);
        graph.remove("tile_url");
        graph.remove("traffic_extract");
        File file = File.createTempFile("valhalla-", ".json", context.getCacheDir());
        try {
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(config.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
            }
            return new Valhalla(file.getAbsolutePath());
        } finally { file.delete(); }
    }

}
