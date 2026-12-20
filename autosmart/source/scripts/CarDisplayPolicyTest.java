package ch.deletescape.lawnchair;
import java.util.Arrays;
public class CarDisplayPolicyTest {
    static void same(int[] got,int l,int r) {
        if(!Arrays.equals(got,new int[]{l,r}))throw new AssertionError(Arrays.toString(got));
    }
    public static void main(String[] args) {
        same(CarDisplayPolicy.safeSides(true,CarDisplayPolicy.AUTO,40,0,0,33,0),33,0);
        same(CarDisplayPolicy.safeSides(true,CarDisplayPolicy.AUTO,40,0,0,0,33),0,33);
        same(CarDisplayPolicy.safeSides(true,CarDisplayPolicy.RIGHT,42,0,20,14,0),14,42);
        same(CarDisplayPolicy.safeSides(true,CarDisplayPolicy.LEFT,42,0,10,50,0),50,10);
        same(CarDisplayPolicy.safeSides(false,CarDisplayPolicy.RIGHT,42,0,0,0,0),0,0);
        same(CarDisplayPolicy.safeSides(true,CarDisplayPolicy.NO_EXTRA,42,12,0,28,0),28,0);
        same(CarDisplayPolicy.safeSides(true,99,42,0,0,0,0),0,0);
        if(CarDisplayPolicy.manualDp(-99)!=16||CarDisplayPolicy.manualDp(200)!=96)
            throw new AssertionError("Invalid manual values not clamped");
        System.out.println("PASS: both cutout sides, manual overrides, orientation, off and bounds.");
    }
}
