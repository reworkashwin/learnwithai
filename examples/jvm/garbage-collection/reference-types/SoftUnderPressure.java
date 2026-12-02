// @jvm-flags: -Xmx32m -Xlog:gc,gc+ergo:stdout:uptime
// @stdout-filter: Attempting|Pause Full|covers
// @nondeterministic: GC timings and heap sizes vary; how many soft references are cleared under pressure is up to the collector
import java.lang.ref.SoftReference;
import java.util.ArrayList;
import java.util.List;

/** A soft-reference cache of cover images: kept while memory is plentiful, given back when it isn't. */
public class SoftUnderPressure {
    static final List<SoftReference<byte[]>> COVERS = new ArrayList<>();

    static long kept() { return COVERS.stream().filter(r -> !r.refersTo(null)).count(); }

    public static void main(String[] args) {
        for (int i = 0; i < 20; i++) COVERS.add(new SoftReference<>(new byte[1_000_000]));   // 20 MB of covers
        System.gc();
        System.out.println("after System.gc():           " + kept() + " of 20 covers kept");

        byte[] report = new byte[12_000_000];                  // a big report needs room right now
        System.out.println("after a 12 MB allocation:    " + kept() + " of 20 covers kept (report: " + report.length / 1_000_000 + " MB)");
        report = null;
        for (int i = 0; i < 20; i++) COVERS.set(i, new SoftReference<>(new byte[1_000_000]));   // refill the cache
        System.out.println("cache refilled:              " + kept() + " of 20 covers kept");

        try {
            byte[] impossible = new byte[40_000_000];           // more than the whole heap
            System.out.println(impossible.length);
        } catch (OutOfMemoryError e) {
            System.out.println("after " + e.getMessage() + ": " + kept() + " of 20 covers kept");
        }
    }
}
