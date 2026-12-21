package com.altabloh.app;

import com.getcapacitor.JSObject;
import java.util.Iterator;

/** Top-level compatibility fields must never alias a package row.
 * The row is also nested in packages; attaching packages to that row makes JSON cyclic.
 */
final class TripCatalogResponse {
    private TripCatalogResponse() {}
    static JSObject copySummary(JSObject row) {
        JSObject summary = new JSObject();
        for (Iterator<String> keys = row.keys(); keys.hasNext();) {
            String key = keys.next();
            summary.put(key, row.opt(key));
        }
        return summary;
    }
}
