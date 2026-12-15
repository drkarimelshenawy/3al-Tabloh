package com.altabloh.app;
import java.util.*;
public final class TripLandmarkSearchTest {
    static int count;
    static void ok(boolean pass){if(!pass)throw new AssertionError("case "+(count+1));count++;}
    public static void main(String[] args){
        TripLandmarkSearch.Plan p=TripLandmarkSearch.split("صيدليه الطيبي محطه الرمل");
        ok(p!=null&&p.name.equals("الطيبي")&&p.landmark.equals("محطه الرمل")&&p.category.equals("amenity:pharmacy"));
        p=TripLandmarkSearch.split("صيدليات اسامه الطيبي بالقرب من محطه الرمل");
        ok(p!=null&&p.name.equals("اسامه الطيبي")&&p.landmark.equals("محطه الرمل"));
        p=TripLandmarkSearch.split("cafe near station");ok(p!=null&&p.name.equals("cafe")&&p.landmark.equals("station")&&p.category==null);
        ok(TripLandmarkSearch.split("صيدليه الطيبي شارع النيل 12")==null);
        ok(TripLandmarkSearch.split("شارع النيل")==null);
        ok(TripLandmarkSearch.split("محطه الرمل") == null);
        ok(TripLandmarkSearch.named("محطه الرمل ترام","محطه الرمل"));
        ok(TripLandmarkSearch.named("صيدليات د اسامه الطيبي","طيبي"));
        ok(!TripLandmarkSearch.named("محطه الرمل الجديده","محطه رمل قديم"));
        ok(!TripLandmarkSearch.named("الطيبيون","الطيبي"));
        TripLandmarkSearch.Anchor near=new TripLandmarkSearch.Anchor("محطة الرمل",29.900,31.200),far=new TripLandmarkSearch.Anchor("محطة الرمل",30.1,31.2);
        ok(TripLandmarkSearch.nearest(29.9035,31.2,Arrays.asList(far,near))==near);
        ok(TripLandmarkSearch.nearest(29.95,31.2,Arrays.asList(near,far))==null);
        ok(TripLandmarkSearch.nearest(Double.NaN,31.2,Arrays.asList(near))==null);
        ok(TripLandmarkSearch.meters(29.9035,31.2,29.9,31.2)>330&&TripLandmarkSearch.meters(29.9035,31.2,29.9,31.2)<350);
        System.out.println(count+" assertions passed (synthetic fixtures)");
    }
}
