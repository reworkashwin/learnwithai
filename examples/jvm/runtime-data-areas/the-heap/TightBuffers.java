import java.util.ArrayList;
import java.util.List;

/** Fills a 64 MB heap with arrays whose data is 256 KB minus 64 bytes, so four of them, headers included, fit in one 1 MB region. */
public class TightBuffers {

    public static void main(String[] args) {
        int arrayBytes = 256 * 1024 - 64;
        List<byte[]> kept = new ArrayList<>();
        try {
            while (true) kept.add(new byte[arrayBytes]);
        } catch (OutOfMemoryError e) {
            int n = kept.size();
            kept = null;                              // let the arrays go before printing
            System.out.println("(256 KB - 64 bytes) arrays: " + n + " fit, about " + n / 4 + " MB of data");
        }
    }
}
// @run-on: 21
// @jvm-flags: -Xmx64m
// @nondeterministic: exact counts depend on the JVM build and GC ergonomics; on HotSpot 21 with G1 these arrays pack four to a region
