import java.util.ArrayList;
import java.util.List;

/** Fills a 64 MB heap twice: with 1 MB arrays, then with 256 KB arrays. How many megabytes fit each time? */
public class Humongous {

    static int fill(int arrayBytes) {
        List<byte[]> kept = new ArrayList<>();
        try {
            while (true) kept.add(new byte[arrayBytes]);
        } catch (OutOfMemoryError e) {
            return kept.size();
        }
    }

    public static void main(String[] args) {
        int big = fill(1024 * 1024);
        System.gc();
        int small = fill(256 * 1024);
        System.out.println("1 MB arrays:   " + big + " fit, about " + big + " MB of data");
        System.out.println("256 KB arrays: " + small + " fit, about " + small / 4 + " MB of data");
    }
}
// @run-on: 21
// @jvm-flags: -Xmx64m
// @nondeterministic: exact counts depend on the JVM build and GC ergonomics; on HotSpot 21 with G1 the 1 MB run consistently fits about half as much data
