import java.util.ArrayList;
import java.util.List;

/** Serial's full GC, phase by phase: an almost empty heap, 2 million dead objects, 2 million live ones. */
public class CompactCost {
    record Review(String text, int stars) { }
    static final List<Review> live = new ArrayList<>();
    static Object sink;

    public static void main(String[] args) {
        System.gc();
        System.out.println("-- almost nothing in the heap:");
        System.gc();
        for (int i = 0; i < 2_000_000; i++) sink = new Review("ok", 5);       // garbage a moment later
        System.out.println("-- 2 million dead objects:");
        System.gc();
        for (int i = 0; i < 2_000_000; i++) live.add(new Review("ok", 5));     // reachable from a static list
        System.out.println("-- 2 million live objects:");
        System.gc();
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseSerialGC -Xms512m -Xmx512m -Xlog:gc+phases
// @stdout-filter: ^--|GC\([1-3]\) Phase
// @nondeterministic: timings differ on every run and machine; compare their sizes, not the exact numbers
