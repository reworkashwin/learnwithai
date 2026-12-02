// @jvm-flags: -Xmx64m -XX:SoftRefLRUPolicyMSPerMB=10
// @nondeterministic: the allowed idle time depends on heap use at the last GC; sleeps and GC timing vary
import java.lang.ref.SoftReference;

/** HotSpot's soft-reference policy: cleared once idle longer than (free heap in MB) x SoftRefLRUPolicyMSPerMB. */
public class SoftRefWindow {
    static long start = System.nanoTime();

    static void gcAndReport(SoftReference<?> idle, SoftReference<?> used) {
        used.get();                                            // a cache hit refreshes the soft reference's timestamp
        System.gc();
        Runtime rt = Runtime.getRuntime();
        long freeMb = (rt.maxMemory() - (rt.totalMemory() - rt.freeMemory())) / (1024 * 1024);
        System.out.printf("t=%4d ms  GC: idle %-7s used %-7s (next allowance about %d MB free x 10 ms = %d ms)%n",
                (System.nanoTime() - start) / 1_000_000, idle.refersTo(null) ? "cleared" : "kept",
                used.refersTo(null) ? "cleared" : "kept", freeMb, freeMb * 10);
    }

    public static void main(String[] args) throws Exception {
        System.gc();                                           // start the soft-reference clock at a known GC
        var idle = new SoftReference<>(new byte[1_000_000]);
        var used = new SoftReference<>(new byte[1_000_000]);
        for (int sleep : new int[] {0, 200, 200, 1_000, 0}) {
            Thread.sleep(sleep);
            gcAndReport(idle, used);
        }
    }
}
