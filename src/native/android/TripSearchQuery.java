package com.altabloh.app;

import java.text.Normalizer;
import java.util.*;

/** Keep MATCH input literal, with exact numeric address terms. */
final class TripSearchQuery {
    private TripSearchQuery() {}
    static String normalize(String input) {
        if(input==null)return "";
        String text=Normalizer.normalize(input,Normalizer.Form.NFKC).toLowerCase(Locale.ROOT).replace("ß","ss").replace('ς','σ');
        StringBuilder out=new StringBuilder();
        String from="أإآٱىیكکة",to="ااااييككه";
        for(int i=0;i<text.length();) {
            int c=text.codePointAt(i);i+=Character.charCount(c);
            if(Character.getType(c)==Character.NON_SPACING_MARK||c==0x640)continue;
            int j=from.indexOf(c);if(j>=0)c=to.charAt(j);
            if(Character.isDigit(c))out.append(Character.digit(c,10));
            else if(Character.isLetter(c)||Character.getType(c)==Character.LETTER_NUMBER||Character.getType(c)==Character.OTHER_NUMBER)out.appendCodePoint(c);
            else if(out.length()>0&&out.charAt(out.length()-1)!=' ')out.append(' ');
        }
        return out.toString().trim();
    }
    static String match(String input) {
        if(input==null||input.length()>160)return "";
        String normalized=normalize(input);if(normalized.isEmpty())return "";
        String[] words=normalized.split(" ");if(words.length>12)return "";
        StringJoiner expression=new StringJoiner(" ");
        for(String word:words) {
            if(word.length()>80)return "";
            expression.add("\""+word+"\"");
        }
        return expression.toString();
    }
    private static final Set<String> GENERIC=new HashSet<>(Arrays.asList("صيدليه","pharmacy","مستشفي","hospital","مطعم","restaurant","محطه","station","شارع","street","ميدان","square","مسجد","mosque","بنك","bank","مدرسه","school","محافظه","governorate","مركز","center","مدينه","city"));
    static final class Variant {
        final String expression; final int quality;
        Variant(String expression,int quality){this.expression=expression;this.quality=quality;}
    }
    private static String literal(String word){return "\""+word+"\"";}
    private static String article(String w){
        if(w.startsWith("ال")&&w.length()>=5)return w.substring(2);
        if(!GENERIC.contains(w)&&w.matches("[\\p{IsArabic}]{3,}"))return "ال"+w;
        return w;
    }
    static List<Variant> variants(String input){
        String exact=match(input);if(exact.isEmpty())return Collections.emptyList();
        String[] words=normalize(input).split(" ");
        List<Variant> result=new ArrayList<>();Set<String> seen=new HashSet<>();
        result.add(new Variant(exact,3));seen.add(exact);
        // Separate literal queries work with both FTS4 query grammars.
        for(int i=0;i<words.length&&result.size()<6;i++){
            String alt=article(words[i]);if(alt.equals(words[i]))continue;
            String[] copy=words.clone();copy[i]=alt;String expr=match(String.join(" ",copy));
            if(!expr.isEmpty()&&seen.add(expr))result.add(new Variant(expr,2));
        }
        String last=words[words.length-1];
        if(last.length()>=3&&!last.matches(".*\\d.*")){
            String prefix=exact.substring(0,exact.length()-last.length()-2)+last+"*";
            if(seen.add(prefix))result.add(new Variant(prefix,2));
        }
        // Relax locality only for category + distinctive name; preserve all numeric terms.
        if(words.length>=3&&GENERIC.contains(words[0])&&!GENERIC.contains(words[1])&&words[1].length()>=3
                &&Arrays.stream(words).noneMatch(w->w.matches(".*\\d.*"))){
            for(String name:new String[]{words[1],article(words[1])}){
                String partial=literal(words[0])+" "+literal(name);
                if(seen.add(partial))result.add(new Variant(partial,1));
            }
        }
        return result;
    }
    static double distance(double lon,double lat,double x,double y) {
        double a=Math.toRadians(y-lat),b=Math.toRadians(x-lon);
        double h=Math.pow(Math.sin(a/2),2)+Math.cos(Math.toRadians(lat))*Math.cos(Math.toRadians(y))*Math.pow(Math.sin(b/2),2);
        return 12742000*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
    }
}
