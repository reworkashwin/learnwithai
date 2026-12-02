import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Serve "search requests" for 2 seconds while a big, changing catalog keeps the collector busy; report latency percentiles. */
public class RequestLatency {
    record Book(String isbn, String title, int[] ratings) {}
    record SearchResult(Book book, double score) {}
    static Object sink;

    public static void main(String[] args) {
        Map<Integer, Book> catalog = new HashMap<>();     // long-lived: about 200,000 Books, constantly replaced
        long[] latency = new long[20_000_000];
        int n = 0;
        long end = System.nanoTime() + 2_000_000_000L;
        while (System.nanoTime() < end && n < latency.length) {
            long t0 = System.nanoTime();
            List<SearchResult> results = new ArrayList<>(); // one request: 20 short-lived results
            for (int i = 0; i < 20; i++) results.add(new SearchResult(new Book("isbn", "Dune", null), i));
            sink = results;
            int key = (int) (t0 % 200_000);                 // and one catalog update: a new Book replaces an old one
            catalog.put(key, new Book("isbn-" + key, "Title " + key, new int[50]));
            latency[n++] = System.nanoTime() - t0;
        }
        long[] l = Arrays.copyOf(latency, n);
        Arrays.sort(l);
        System.out.printf("requests: %,d%n", n);
        for (double p : new double[] {50, 99, 99.9, 99.99})
            System.out.printf("p%-6s %,10.1f µs%n", p, l[(int) Math.min(n - 1, Math.ceil(p / 100 * n) - 1)] / 1e3);
        System.out.printf("max     %,10.1f µs%n", l[n - 1] / 1e3);
        for (var gc : java.lang.management.ManagementFactory.getGarbageCollectorMXBeans())
            System.out.printf("%-20s %3d collections, %5d ms in total%n", gc.getName(), gc.getCollectionCount(), gc.getCollectionTime());
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseParallelGC -Xmx512m
// @nondeterministic: latencies and GC counts depend on the machine, the JIT and what else is running
