package com.altabloh.app;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Launcher-independent, logical grid. Inspired by AutoSmart's vacancy/placement policy. */
final class DriveNativeLayout {
    static final int COLUMNS = 12, ROWS = 12;
    enum Kind { CLOCK, SPEED, MAP, MEDIA, TRIP, OBD, RPM, ENGINE_TEMP, VOLTAGE, FUEL, VEHICLE, WEATHER, PRAYER, MAINTENANCE }
    static final class Card {
        final Kind kind;
        final int x, y, w, h;
        Card(Kind kind, int x, int y, int w, int h) {
            this.kind = kind; this.x = x; this.y = y; this.w = w; this.h = h;
        }
    }
    private final List<Card> cards;
    DriveNativeLayout(List<Card> initial) {
        ArrayList<Card> accepted = new ArrayList<>();
        for (Card card : initial) {
            if (!vacant(accepted, card)) throw new IllegalArgumentException("Invalid grid");
            accepted.add(card);
        }
        cards = Collections.unmodifiableList(accepted);
    }
    List<Card> cards() { return cards; }
    static DriveNativeLayout defaults(boolean landscape) {
        List<Card> cards = new ArrayList<>();
        if (landscape) {
            cards.add(new Card(Kind.MAP, 0, 0, 7, 9));
            cards.add(new Card(Kind.SPEED, 7, 0, 5, 5));
            cards.add(new Card(Kind.CLOCK, 7, 5, 5, 4));
            cards.add(new Card(Kind.MEDIA, 0, 9, 4, 3));
            cards.add(new Card(Kind.TRIP, 4, 9, 4, 3));
            cards.add(new Card(Kind.OBD, 8, 9, 4, 3));
        } else {
            cards.add(new Card(Kind.CLOCK, 0, 0, 6, 2));
            cards.add(new Card(Kind.SPEED, 6, 0, 6, 2));
            cards.add(new Card(Kind.MAP, 0, 2, 12, 5));
            cards.add(new Card(Kind.MEDIA, 0, 7, 12, 3));
            cards.add(new Card(Kind.TRIP, 0, 10, 6, 2));
            cards.add(new Card(Kind.OBD, 6, 10, 6, 2));
        }
        return new DriveNativeLayout(cards);
    }
    private static boolean vacant(List<Card> others, Card c) {
        if (c == null || c.kind == null || c.x < 0 || c.y < 0 || c.w < 2 || c.h < 2 ||
                c.w > COLUMNS || c.h > ROWS || c.x > COLUMNS-c.w || c.y > ROWS-c.h) return false;
        for (Card a : others) {
            if (a.kind == c.kind || (c.x < a.x+a.w && a.x < c.x+c.w && c.y < a.y+a.h && a.y < c.y+c.h)) return false;
        }
        return true;
    }
    /** Atomic add/move/resize. Invalid edits preserve the previous immutable layout. */
    DriveNativeLayout place(Card proposed) {
        if (proposed == null) return this;
        List<Card> next = new ArrayList<>();
        for (Card c : cards) if (c.kind != proposed.kind) next.add(c);
        if (!vacant(next, proposed)) return this;
        next.add(proposed);
        return new DriveNativeLayout(next);
    }
    /** Swap two occupied slots without breaking the grid, even for different card sizes. */
    DriveNativeLayout swap(Kind first,Kind second){
        Card a=find(first),b=find(second);
        if(a==null||b==null||first==second)return this;
        List<Card> next=new ArrayList<>();
        for(Card c:cards){
            if(c.kind==first)next.add(new Card(first,b.x,b.y,b.w,b.h));
            else if(c.kind==second)next.add(new Card(second,a.x,a.y,a.w,a.h));
            else next.add(c);
        }
        return new DriveNativeLayout(next);
    }
    /** Prefer vacant moves; when dropped over another card, exchange their slots. */
    DriveNativeLayout moveOrSwap(Card proposed){
        if(proposed==null)return this;
        Card old=find(proposed.kind);
        if(old==null||proposed.w!=old.w||proposed.h!=old.h)return this;
        DriveNativeLayout moved=place(proposed);
        if(moved!=this)return moved;
        if(proposed.x<0||proposed.y<0||proposed.x>=COLUMNS||proposed.y>=ROWS)return this;
        double cx=proposed.x+proposed.w/2.0,cy=proposed.y+proposed.h/2.0;
        for(Card c:cards)if(c.kind!=proposed.kind&&cx>=c.x&&cx<c.x+c.w&&cy>=c.y&&cy<c.y+c.h)
            return swap(proposed.kind,c.kind);
        return this;
    }
    Card find(Kind kind) {
        for(Card c:cards)if(c.kind==kind)return c;
        return null;
    }
    static int minWidth(Kind kind){return kind==Kind.MAP?4:kind==Kind.SPEED||kind==Kind.RPM?3:2;}
    static int minHeight(Kind kind){return minWidth(kind);}
    DriveNativeLayout add(Kind kind) {
        if(kind==null||find(kind)!=null)return this;
        int w=kind==Kind.MAP?4:3,h=kind==Kind.MAP?4:kind==Kind.SPEED||kind==Kind.RPM?3:2;
        for(int y=0;y<=ROWS-h;y++)for(int x=0;x<=COLUMNS-w;x++){
            DriveNativeLayout next=place(new Card(kind,x,y,w,h));
            if(next!=this)return next;
        }
        return this;
    }
    DriveNativeLayout replace(Kind oldKind,Kind nextKind){
        Card old=find(oldKind);
        if(old==null||nextKind==null||find(nextKind)!=null)return this;
        DriveNativeLayout next=remove(oldKind);
        return next.place(new Card(nextKind,old.x,old.y,old.w,old.h));
    }
    String encode(){
        StringBuilder out=new StringBuilder("1");
        for(Card c:cards)out.append(';').append(c.kind.name()).append(',').append(c.x).append(',').append(c.y).append(',').append(c.w).append(',').append(c.h);
        return out.toString();
    }
    static DriveNativeLayout decode(String raw,boolean landscape){return decode(raw,defaults(landscape));}
    static DriveNativeLayout decode(String raw,DriveNativeLayout fallback){
        if(raw==null||raw.length()>1500)return fallback;
        try{
            String[] rows=raw.split(";",-1);
            if(!"1".equals(rows[0])||rows.length>Kind.values().length+1)throw new IllegalArgumentException();
            List<Card> cards=new ArrayList<>();
            for(int i=1;i<rows.length;i++){
                String[] p=rows[i].split(",",-1);
                if(p.length!=5)throw new IllegalArgumentException();
                Card c=new Card(Kind.valueOf(p[0]),Integer.parseInt(p[1]),Integer.parseInt(p[2]),Integer.parseInt(p[3]),Integer.parseInt(p[4]));
                if(c.w<2||c.h<2)throw new IllegalArgumentException();
                cards.add(c);
            }
            return new DriveNativeLayout(cards);
        }catch(RuntimeException e){return fallback;}
    }
    DriveNativeLayout remove(Kind kind) {
        List<Card> next = new ArrayList<>();
        for (Card c : cards) if (c.kind != kind) next.add(c);
        return next.size() == cards.size() ? this : new DriveNativeLayout(next);
    }
}
