package ch.deletescape.lawnchair;
import java.util.Arrays;
public final class CarDockPlacementTest {
    private static void eq(int[] actual,int... expected){
        if(!Arrays.equals(actual,expected))throw new AssertionError(Arrays.toString(actual));
    }
    private static void blocked(int[] actual){
        if(actual!=null)throw new AssertionError(Arrays.toString(actual));
    }
    public static void main(String[] args){
        CarDockPlacement.Vacancy all=(x,y,w,h)->true;
        eq(CarDockPlacement.near(0,21,16,3,12,2,16,24,all),0,21);
        eq(CarDockPlacement.near(0,21,16,3,16,4,16,24,all),0,20);
        eq(CarDockPlacement.near(3,5,5,1,5,2,16,24,(x,y,w,h)->y==4),3,4);
        eq(CarDockPlacement.near(0,3,1,21,2,21,16,24,all),0,3);
        blocked(CarDockPlacement.near(0,21,16,3,17,3,16,24,all));
        blocked(CarDockPlacement.near(0,3,1,21,2,21,16,24,(x,y,w,h)->false));
        blocked(CarDockPlacement.near(0,0,2,2,2,2,16,24,(x,y,w,h)->x>5));
        System.out.println("PASS: 7 fit, shrink, extend, preserve-anchor and no-overlap cases");
    }
}
