package ch.deletescape.lawnchair;

/** Resizing can grow from either edge, but never displaces a neighboring widget. */
final class CarDockPlacement {
    interface Vacancy { boolean isVacant(int x, int y, int w, int h); }
    private CarDockPlacement() {}

    static int[] near(int x,int y,int oldW,int oldH,int w,int h,int cols,int rows,Vacancy vacancies) {
        if(w<1||h<1||w>cols||h>rows)return null;
        int bestDistance=Integer.MAX_VALUE;
        int[] best=null;
        for(int row=Math.max(0,y-h+1);row<=Math.min(rows-h,y+oldH-1);row++){
            for(int col=Math.max(0,x-w+1);col<=Math.min(cols-w,x+oldW-1);col++){
                int distance=Math.abs(col-x)+Math.abs(row-y);
                if(distance<bestDistance && vacancies.isVacant(col,row,w,h)){
                    best=new int[]{col,row};bestDistance=distance;
                }
            }
        }
        return best;
    }
}
