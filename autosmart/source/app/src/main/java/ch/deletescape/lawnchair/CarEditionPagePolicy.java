package ch.deletescape.lawnchair;

import java.util.List;

/** Choose a stable dashboard ID at launch before the view is bound. */
final class CarEditionPagePolicy {
    private CarEditionPagePolicy() {}

    static int firstPage(List<Long> orderedIds, int previousIndex, long carHomeId,
                         boolean openHome) {
        if (openHome && carHomeId >= 0) {
            int homeIndex = orderedIds.indexOf(carHomeId);
            if (homeIndex >= 0) return homeIndex;
        }
        return previousIndex >= 0 && previousIndex < orderedIds.size() ? previousIndex : -1;
    }
}
