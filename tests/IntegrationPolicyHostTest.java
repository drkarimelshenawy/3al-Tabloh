package com.altabloh.app;
public final class IntegrationPolicyHostTest {
    private static int passed;
    private static void check(boolean condition) {
        if(!condition) throw new AssertionError("case "+(passed+1));
        passed++;
    }
    public static void main(String[] args) {
        check(TablohIntegrationPolicy.navigationCandidate("com.google.android.apps.maps","navigation",true,false));
        check(TablohIntegrationPolicy.navigationCandidate("com.waze","navigation",true,false));
        check(!TablohIntegrationPolicy.navigationCandidate("com.whatsapp","navigation",true,false));
        check(!TablohIntegrationPolicy.navigationCandidate("com.waze","message",true,false));
        check(!TablohIntegrationPolicy.navigationCandidate("com.waze","navigation",false,false));
        check(!TablohIntegrationPolicy.navigationCandidate("com.waze","navigation",true,true));
        check(!TablohIntegrationPolicy.navigationCandidate(null,null,true,false));
        check("المنصورة".equals(TablohIntegrationPolicy.destination("  المنصورة  ")));
        check(TablohIntegrationPolicy.destination(" ")==null);
        check(TablohIntegrationPolicy.destination("bad\ntext")==null);
        check(TablohIntegrationPolicy.destination("a".repeat(161))==null);
        check(TablohIntegrationPolicy.seekPosition(0L,100L)==0);
        check(TablohIntegrationPolicy.seekPosition(100L,100L)==100);
        check(TablohIntegrationPolicy.seekPosition(101L,100L)==-1);
        check(TablohIntegrationPolicy.seekPosition(null,100L)==-1);
        check(TablohIntegrationPolicy.seekPosition(0L,-1L)==-1);
        System.out.println("PASS: "+passed+" host-JVM policy cases");
    }
}
