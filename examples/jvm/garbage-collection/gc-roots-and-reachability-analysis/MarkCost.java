import java.util.ArrayList;
import java.util.List;

/** How long does marking take when the heap holds almost nothing, 2 million dead objects, or 2 million live ones? */
public class MarkCost {
    record Review(String text, int stars) { }
    static final List<Review> live = new ArrayList<>();
    static Object sink;

    public static void main(String[] args) {
        System.gc();
        System.out.println("-- almost nothing in the heap:");
        System.gc();
        for (int i = 0; i < 2_000_000; i++) sink = new Review("ok", 5);       // each one is garbage a moment later
        System.out.println("-- 2 million dead objects:");
        System.gc();
        for (int i = 0; i < 2_000_000; i++) live.add(new Review("ok", 5));     // all reachable from a static list
        System.out.println("-- 2 million live objects:");
        System.gc();
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseSerialGC -Xms512m -Xmx512m -Xlog:gc+phases
// @stdout-filter: ^--|GC\([1-3]\) Phase 1
// @nondeterministic: timings differ on every run and machine; compare their sizes, not the exact numbers
