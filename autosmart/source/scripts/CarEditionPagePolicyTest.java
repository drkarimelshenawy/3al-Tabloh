package ch.deletescape.lawnchair;
import java.util.Arrays;
import java.util.Collections;

public final class CarEditionPagePolicyTest {
    private static void expect(int got, int expected) {
        if (got != expected) throw new AssertionError(got + " != " + expected);
    }
    public static void main(String[] args) {
        java.util.List<Long> pages = Arrays.asList(0L, 11L, 20L, 21L, 31L);
        expect(CarEditionPagePolicy.firstPage(pages, 0, 20, true), 2);
        expect(CarEditionPagePolicy.firstPage(pages, 2, 21, true), 3);
        expect(CarEditionPagePolicy.firstPage(pages, 4, 20, false), 4);
        expect(CarEditionPagePolicy.firstPage(pages, 1, 99, true), 1);
        expect(CarEditionPagePolicy.firstPage(pages, 5, 0, false), -1);
        expect(CarEditionPagePolicy.firstPage(Collections.emptyList(), 0, -1, true), -1);
        expect(CarEditionPagePolicy.firstPage(Arrays.asList(21L, 0L, 20L), -1, 21, true), 0);
        System.out.println("PASS: 7 cold home, rotation, rebind, missing-page and reordered-page cases");
    }
}
