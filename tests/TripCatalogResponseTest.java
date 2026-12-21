package com.altabloh.app;

import com.getcapacitor.JSObject;
import org.json.JSONObject;

public final class TripCatalogResponseTest {
    public static void main(String[] args) throws Exception {
        JSObject row = new JSObject().put("id","eg-alx").put("received",42)
            .put("profiles", new JSObject().put("balanced",new JSObject().put("installed",true)));
        JSObject other = new JSObject().put("id","eg-cai");
        JSObject packages = new JSObject().put("eg-alx",row).put("eg-cai",other);
        // Reproduce the pre-fix alias and its actual serialization error.
        row.put("packages",packages);
        boolean failed = false;
        try { row.toString(); } catch (StackOverflowError expected) { failed = true; }
        if (!failed) throw new AssertionError("Cyclic JSON did not reproduce StackOverflowError");
        row.remove("packages");
        JSObject summary = TripCatalogResponse.copySummary(row)
            .put("packages",packages).put("backgroundDownloads",true).put("transferState","waiting");
        JSONObject result = new JSONObject(summary.toString());
        if (!"eg-alx".equals(result.getString("id")) ||
            result.getInt("received")!=42 ||
            !result.getJSONObject("profiles").getJSONObject("balanced").getBoolean("installed") ||
            result.getJSONObject("packages").length()!=2 ||
            result.getJSONObject("packages").getJSONObject("eg-alx").has("packages") ||
            !result.getBoolean("backgroundDownloads") ||
            !"waiting".equals(result.getString("transferState")) || row.has("packages"))
            throw new AssertionError("response contract changed");
        System.out.println("PASS: old cyclic response reproduces StackOverflowError; corrected response serializes with intact fields");
    }
}
