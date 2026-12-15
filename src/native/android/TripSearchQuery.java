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
    static double distance(double lon,double lat,double x,double y) {
        double a=Math.toRadians(y-lat),b=Math.toRadians(x-lon);
        double h=Math.pow(Math.sin(a/2),2)+Math.cos(Math.toRadians(lat))*Math.cos(Math.toRadians(y))*Math.pow(Math.sin(b/2),2);
        return 12742000*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
    }
}
