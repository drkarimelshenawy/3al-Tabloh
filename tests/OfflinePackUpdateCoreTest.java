package com.altabloh.app;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import com.altabloh.app.OfflinePackUpdateCore.Baseline;
import com.altabloh.app.OfflinePackUpdateCore.Release;
import com.altabloh.app.OfflinePackUpdateCore.Offer;

public final class OfflinePackUpdateCoreTest {
    private static final String A = "a".repeat(64), B = "b".repeat(64), C = "c".repeat(64);
    private static final List<String> EMPTY = Collections.emptyList();
    private static final List<String> PRIOR = Collections.singletonList(A);
    private static final String ID = "eg-c-map";
    private static Release release(String sha, long generation, List<String> replaces, long bytes, boolean available, String reason) {
        return new Release("map", ID, sha, generation, replaces, bytes, available, reason, ID+"-20261220");
    }
    private static List<Offer> offer(long gen, Release... rows) {
        return OfflinePackUpdateCore.compare(Collections.singletonList(new Baseline("map", ID, A, gen)), Arrays.asList(rows));
    }
    private static void require(boolean yes, String reason) { if (!yes) throw new AssertionError(reason); }
    public static void main(String[] args) {
        Release update = release(B, 2, EMPTY, 4242, true, "إضافة شوارع\nجديدة");
        Offer item = offer(1, update, update).get(0);
        require(offer(1, update, update).size()==1, "identical duplicates collapse");
        require(item.next.bytes==4242 && "إضافة شوارع جديدة".equals(item.next.reason), "exact bytes and note");
        require(item.notificationKey.equals("map:" + ID + ":" + B), "stable keyed notification");
        require(offer(1, release(B,2,EMPTY,4242,true,null)).get(0).next.reason==null, "no invented reason");
        require(offer(0, update).isEmpty(), "unknown generation without known predecessor");
        require(offer(0, release(B,0,PRIOR,7,true,null)).size()==1, "exact predecessor is allowed");
        require(offer(0, release(B,0,List.of(C),7,true,null)).isEmpty(), "unknown predecessor");
        require(offer(2, release(B,1,PRIOR,4,true,null)).isEmpty(), "older generation blocked");
        require(offer(2, release(B,2,PRIOR,4,true,null)).isEmpty(), "conflicting equal generation");
        require(offer(1, release(A,2,EMPTY,4,true,null)).isEmpty(), "same bytes are current");
        require(offer(1, release(B,2,EMPTY,4,false,null)).isEmpty(), "unpublished content skipped");
        require(offer(1, release(B,2,EMPTY,-1,true,null)).isEmpty(), "missing size");
        require(offer(1, update,release(C,3,EMPTY,4,true,null)).isEmpty(), "ambiguities suppressed");
        require(OfflinePackUpdateCore.compare(Collections.emptyList(),List.of(update)).isEmpty(),"not installed");
        require(OfflinePackUpdateCore.compare(List.of(new Baseline("graph",ID,A,1)),List.of(update)).isEmpty(),"types stay independent");
        System.out.println("OfflinePackUpdateCoreTest PASS");
    }
}
