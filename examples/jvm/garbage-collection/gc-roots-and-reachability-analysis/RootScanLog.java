import java.util.ArrayList;
import java.util.List;

/** Trigger one young collection and let G1's trace log list the root categories it scanned. */
public class RootScanLog {
    static final List<byte[]> kept = new ArrayList<>();
    static Object sink;

    public static void main(String[] args) {
        for (int i = 0; i < 200_000; i++) {
            byte[] page = new byte[512];
            if (i % 100 == 0) kept.add(page);          // a few survivors
            sink = page;
        }
        System.out.println("kept " + kept.size() + " pages");
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseG1GC -Xmx64m -Xlog:gc+phases=trace
// @stdout-filter: GC\(0\).*(Ext Root Scanning|Roots \(ms\))
// @nondeterministic: the timings differ on every run; the list of root categories is what matters
