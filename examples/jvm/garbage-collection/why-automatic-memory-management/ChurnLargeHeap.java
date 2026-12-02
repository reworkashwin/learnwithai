import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.util.ArrayDeque;

/** Bookshelf's search handler, simplified: each request allocates ~10 KB; only the last 200 results (~2 MB) stay live. */
public class ChurnLargeHeap {
    static final ArrayDeque<byte[]> recent = new ArrayDeque<>();

    public static void main(String[] args) {
        long maxHeapMb = Runtime.getRuntime().maxMemory() >> 20;
        for (int request = 0; request < 200_000; request++) {
            recent.addLast(new byte[10_240]);              // ~10 KB per request, 2 GB in total
            if (recent.size() > 200) recent.removeFirst(); // the oldest result becomes garbage
        }
        long count = 0, gcMs = 0;
        for (GarbageCollectorMXBean gc : ManagementFactory.getGarbageCollectorMXBeans()) {
            count += gc.getCollectionCount();
            gcMs += gc.getCollectionTime();
        }
        System.out.printf("max heap %d MB: %d collections, %d ms spent collecting%n", maxHeapMb, count, gcMs);
    }
}
// @run-on: 21
// @jvm-flags: -Xmx512m
// @nondeterministic: collection counts and times vary from run to run and machine to machine
