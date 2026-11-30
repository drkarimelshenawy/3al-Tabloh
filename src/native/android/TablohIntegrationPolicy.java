package com.altabloh.app;

/** Pure allow-list policy. No Android, storage or network dependencies. */
final class TablohIntegrationPolicy {
    static final String MAPS = "com.google.android.apps.maps";
    static final String WAZE = "com.waze";
    static boolean navigationCandidate(String pkg, String category, boolean ongoing, boolean groupSummary) {
        return (MAPS.equals(pkg) || WAZE.equals(pkg))
                && "navigation".equals(category) && ongoing && !groupSummary;
    }
    static String destination(String text) {
        if (text == null || text.length() > 160) return null;
        for (int i=0;i<text.length();i++) {
            char c=text.charAt(i);
            if (Character.isISOControl(c) || c=='\u2028' || c=='\u2029'
                || (c>='\u202a' && c<='\u202e') || (c>='\u2066' && c<='\u2069')) return null;
        }
        String clean=text.trim();
        return clean.isEmpty()?null:clean;
    }
    static long seekPosition(Long requested, long duration) {
        return requested != null && duration > 0 && requested >= 0 && requested <= duration
                ? requested : -1L;
    }
}
