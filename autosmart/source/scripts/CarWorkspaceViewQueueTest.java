package ch.deletescape.lawnchair;
import java.util.Arrays;
import java.util.ArrayList;
import java.util.List;
public final class CarWorkspaceViewQueueTest {
    public static void main(String[] args){
        CarWorkspaceViewQueue q=new CarWorkspaceViewQueue();
        List<String> views=new ArrayList<>();
        views.add("dashboard");
        q.replace(Arrays.asList(()->{views.add("legacy");q.reveal();},()->views.add("second")));
        if(views.size()!=1||!q.pending())throw new AssertionError("old views created during launch");
        q.reveal();q.reveal();
        if(!views.equals(Arrays.asList("dashboard","legacy","second"))||q.pending())
            throw new AssertionError("views must attach exactly once on explicit navigation");
        q.replace(Arrays.asList(()->views.add("stale")));q.clear();q.reveal();
        if(views.contains("stale"))throw new AssertionError("rebind must discard old view tasks");
        q.replace(Arrays.asList(()->views.add("old")));
        q.replace(Arrays.asList(()->views.add("new")));
        q.reveal();
        if(views.contains("old")||!views.contains("new"))throw new AssertionError("new bind replaces old bind");
        System.out.println("PASS: no secondary views on launch; order, reentrant reveal, rebind and replacement.");
    }
}
