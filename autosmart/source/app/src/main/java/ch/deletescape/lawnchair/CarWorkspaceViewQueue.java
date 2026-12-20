package ch.deletescape.lawnchair;

import java.util.ArrayList;
import java.util.Collection;

/** Stores only view-creation callbacks, not the persisted workspace data. Main thread only. */
final class CarWorkspaceViewQueue {
    private final ArrayList<Runnable> deferred=new ArrayList<>();
    void replace(Collection<Runnable> next){deferred.clear();deferred.addAll(next);}
    void clear(){deferred.clear();}
    boolean pending(){return !deferred.isEmpty();}
    void reveal(){
        if(deferred.isEmpty())return;
        ArrayList<Runnable> batch=new ArrayList<>(deferred);
        deferred.clear(); // Make recursive UI callbacks and repeated gestures safe.
        for(Runnable view:batch)view.run();
    }
}
