import java.util.ArrayList;
import java.util.List;

public class HeapFull {
    public static void main(String[] args) {
        System.out.println("max heap: " + Runtime.getRuntime().maxMemory() / (1024 * 1024) + " MB");
        List<byte[]> covers = new ArrayList<>();      // keep a reference to every array, so none can be collected
        try {
            while (true) covers.add(new byte[1024 * 1024]);   // 1 MB each, like a book-cover image
        } catch (OutOfMemoryError e) {
            int kept = covers.size();
            covers = null;                            // drop them all, so the program can continue
            System.out.println("caught: " + e);
            System.out.println("1 MB arrays kept before the 64 MB heap was full: between 20 and 50? " + (kept >= 20 && kept <= 50));
        }
        try {
            long[] tooBig = new long[Integer.MAX_VALUE];
        } catch (OutOfMemoryError e) {
            System.out.println("caught: " + e);
        }
    }
}
// @run-on: 21
// @jvm-flags: -Xmx64m
