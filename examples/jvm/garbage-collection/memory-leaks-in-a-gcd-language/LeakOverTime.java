// @run-on: 21
// @jvm-flags: -Xmx256m
// @nondeterministic: heap sizes after GC vary slightly between runs; the histogram's rank column depends on JDK-internal objects
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.util.*;
import javax.management.ObjectName;

/** Watching a slow leak the way monitoring does: old generation after GC, and class histogram diffs. */
public class LeakOverTime {
    record Book(String isbn, byte[] cover) {}
    record SearchResult(String query, List<Book> books) {}          // garbage after every request
    record Session(String user, byte[] cart) {}
    static final Map<String, Session> SESSIONS = new HashMap<>();   // the leak: sessions are never expired

    static void serveOneHour(int hour) {
        for (int r = 0; r < 20_000; r++) {
            var result = new SearchResult("q" + r, List.of(new Book("isbn-" + r, new byte[200])));
            if (result.books().isEmpty()) throw new AssertionError();
            if (r % 10 == 0) SESSIONS.put("user-" + hour + "-" + r, new Session("user-" + r, new byte[2_000]));
        }
    }

    /** jcmd <pid> GC.class_histogram, as the DiagnosticCommand MBean offers it: instances per class, after a full GC. */
    static Map<String, Long> histogram() throws Exception {
        String text = (String) ManagementFactory.getPlatformMBeanServer().invoke(
                new ObjectName("com.sun.management:type=DiagnosticCommand"), "gcClassHistogram",
                new Object[] {null}, new String[] {String[].class.getName()});
        Map<String, Long> instances = new HashMap<>();
        for (String line : text.split("\n")) {
            String[] f = line.trim().split("\\s+");   // " 12:  10000  240000  LeakOverTime$Session" or "...  [B (java.base@21...)"
            if (f.length >= 4 && f[0].endsWith(":")) instances.put(f[3], Long.parseLong(f[1]));
        }
        return instances;
    }

    static long oldGenAfterGcKb() {
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans())
            if (pool.getName().equals("G1 Old Gen")) return pool.getCollectionUsage().getUsed() / 1024;
        throw new IllegalStateException("not running G1");
    }

    public static void main(String[] args) throws Exception {
        Map<String, Long> first = null, last = null;
        for (int hour = 1; hour <= 6; hour++) {
            serveOneHour(hour);
            last = histogram();                                        // runs a full GC first, so it also refreshes "after GC"
            if (first == null) first = last;
            System.out.printf("hour %d: old gen after GC %,6d KB%n", hour, oldGenAfterGcKb());
        }
        Map<String, Long> a = first, b = last;
        System.out.println("Biggest growth in instance count, hour 1 -> hour 6:");
        b.keySet().stream()
                .sorted(Comparator.comparingLong((String c) -> b.get(c) - a.getOrDefault(c, 0L)).reversed())
                .limit(5)
                .forEach(c -> System.out.printf("  %+,8d  %s%n", b.get(c) - a.getOrDefault(c, 0L), c));
    }
}
