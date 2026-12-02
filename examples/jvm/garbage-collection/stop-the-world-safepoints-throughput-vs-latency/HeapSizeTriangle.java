import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** The same workload with three heap sizes (Parallel GC): footprint, throughput and the longest pause pull against each other. */
public class HeapSizeTriangle {
    record Book(String isbn, String title, int[] ratings) {}
    static Object sink;

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            String java = ProcessHandle.current().info().command().orElseThrow();
            System.out.println("heap      GC pauses   time paused   throughput   longest pause   heap committed");
            for (String heap : new String[] {"-Xmx160m", "-Xmx400m", "-Xmx1600m"}) {
                Process p = new ProcessBuilder(java, "-XX:+UseParallelGC", heap, "-Xms" + heap.substring(4),
                        "-cp", System.getProperty("java.class.path"), "HeapSizeTriangle", heap.substring(4)).inheritIO().start();
                p.waitFor();
            }
            return;
        }
        List<Long> pauses = new ArrayList<>();            // every GC's duration, reported by the JVM after each GC
        for (var gc : java.lang.management.ManagementFactory.getGarbageCollectorMXBeans())
            ((javax.management.NotificationEmitter) gc).addNotificationListener((n, h) ->
                    pauses.add(com.sun.management.GarbageCollectionNotificationInfo.from(
                            (javax.management.openmbean.CompositeData) n.getUserData()).getGcInfo().getDuration()), null, null);
        Map<Integer, Book> catalog = new HashMap<>();     // about 300,000 long-lived Books (~70 MB), constantly replaced
        long requests = 0, end = System.nanoTime() + 2_000_000_000L;
        while (System.nanoTime() < end) {
            for (int i = 0; i < 20; i++) sink = new Book("isbn", "Dune", null);
            int key = (int) (requests % 300_000);
            catalog.put(key, new Book("isbn-" + key, "Title", new int[40]));
            requests++;
        }
        Thread.sleep(100);                                // let the last notifications arrive
        long gcMs = 0, longest = 0;
        for (long d : pauses) { gcMs += d; longest = Math.max(longest, d); }
        System.out.printf("%-8s %10d %10d ms %11.0f %% %12d ms %11d MB%n", args[0], pauses.size(), gcMs,
                100.0 - gcMs / 20.0,                      // throughput: % of the 2,000 ms NOT spent in GC pauses
                longest, Runtime.getRuntime().totalMemory() / (1024 * 1024));
    }
}
// @run-on: 21
// @nondeterministic: GC counts, times and request counts depend on the machine and the JIT
