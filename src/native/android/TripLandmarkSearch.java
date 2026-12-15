package com.altabloh.app;

import java.util.*;

/** Interpret a named place and a nearby named landmark without inventing an address. */
final class TripLandmarkSearch {
    private static final Map<String,String> CATEGORIES=new HashMap<>();
    private static final Set<String> MARKERS=new HashSet<>(Arrays.asList("محطه","ميدان","شارع","station","square","street"));
    static {
        CATEGORIES.put("صيدليه","amenity:pharmacy");CATEGORIES.put("صيدليات","amenity:pharmacy");CATEGORIES.put("pharmacy","amenity:pharmacy");
        CATEGORIES.put("مستشفي","amenity:hospital");CATEGORIES.put("hospital","amenity:hospital");
        CATEGORIES.put("مطعم","amenity:restaurant");CATEGORIES.put("restaurant","amenity:restaurant");
        CATEGORIES.put("بنك","amenity:bank");CATEGORIES.put("bank","amenity:bank");
    }
    static final class Plan {
        final String name,landmark,category;
        Plan(String name,String landmark,String category){this.name=name;this.landmark=landmark;this.category=category;}
    }
    static Plan split(String normalized){
        if(normalized==null||normalized.length()>160||normalized.matches(".*[0-9].*"))return null;
        String[] words=normalized.trim().split(" +");
        if(words.length<3||words.length>12)return null;
        String category=CATEGORIES.get(words[0]);
        int start=category==null?0:1;
        for(int i=start+1;i<words.length-1;i++){
            int anchor=i;
            boolean explicit=Arrays.asList("قرب","بجوار","عند","near").contains(words[i]);
            if(explicit)anchor=i+1;
            else if("بالقرب".equals(words[i])&&i+2<words.length&&"من".equals(words[i+1])){explicit=true;anchor=i+2;}
            else if(category==null||!MARKERS.contains(words[i]))continue;
            if(anchor>=words.length||i<=start)continue;
            String name=String.join(" ",Arrays.copyOfRange(words,start,i));
            String landmark=String.join(" ",Arrays.copyOfRange(words,anchor,words.length));
            if(name.length()<3||landmark.length()<3||(!explicit&&words.length-anchor<2))continue;
            return new Plan(name,landmark,category);
        }
        return null;
    }
    private static String bare(String word){return word.startsWith("ال")&&word.length()>=5?word.substring(2):word;}
    static boolean named(String label,String query){
        if(label==null||query==null||query.isEmpty())return false;
        String[] words=label.split(" +"), wanted=query.split(" +");
        for(int i=0;i+wanted.length<=words.length;i++){
            boolean match=true;
            for(int j=0;j<wanted.length;j++)if(!bare(words[i+j]).equals(bare(wanted[j]))){match=false;break;}
            if(match)return true;
        }
        return false;
    }
    static final class Anchor {
        final String name;final double lon,lat;
        Anchor(String name,double lon,double lat){this.name=name;this.lon=lon;this.lat=lat;}
    }
    static double meters(double x,double y,double lon,double lat){
        double dy=Math.toRadians(lat-y),dx=Math.toRadians(lon-x);
        double h=Math.pow(Math.sin(dy/2),2)+Math.cos(Math.toRadians(y))*Math.cos(Math.toRadians(lat))*Math.pow(Math.sin(dx/2),2);
        return 12742000*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
    }
    static Anchor nearest(double x,double y,List<Anchor> anchors){
        if(!Double.isFinite(x)||!Double.isFinite(y))return null;
        Anchor best=null;double distance=2000;
        for(Anchor a:anchors){
            if(!Double.isFinite(a.lon)||!Double.isFinite(a.lat))continue;
            double d=meters(x,y,a.lon,a.lat);
            if(d<distance){best=a;distance=d;}
        }
        return best;
    }
}
