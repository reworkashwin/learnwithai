import java.util.ArrayList;
import java.util.List;

/** Allocate 40 MB of 1 KB pages, keep every tenth one, then ask for a full collection. */
public class G1FullPhases {
    static final List<byte[]> kept = new ArrayList<>();

    public static void main(String[] args) {
        for (int i = 0; i < 40_000; i++) {
            byte[] page = new byte[1024];
            if (i % 10 == 0) kept.add(page);             // 4,000 pages (about 4 MB) stay reachable
        }
        System.gc();
        System.out.println("kept " + kept.size() + " pages");
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseG1GC -Xmx64m -Xlog:gc,gc+phases
// @stdout-filter: Using|Pause|Phase [0-9]|kept
// @nondeterministic: the number of young collections, heap sizes and timings vary between runs
