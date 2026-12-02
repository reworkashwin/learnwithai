import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.lang.management.MemoryType;
import java.nio.file.Path;
import java.util.*;

/** Watch a running Bookshelf JVM from outside (jstat, jcmd) and from inside (MXBeans), without restarting it. */
public class GcTools {
    record Book(String isbn, String title, int pages) {}
    record SearchResult(Book book, String snippet, double score) {}
    static final Map<Integer, Book> catalog = new HashMap<>();
    static volatile Object sink;

    public static void main(String[] args) throws Exception {
        for (int i = 0; i < 300_000; i++) catalog.put(i, new Book("isbn-" + i, "Title " + i, i % 900));
        Thread worker = new Thread(GcTools::serveForever, "request-worker");
        worker.setDaemon(true);                           // the JVM may exit while it is still running
        worker.start();

        String pid = String.valueOf(ProcessHandle.current().pid());
        Path bin = Path.of(System.getProperty("java.home"), "bin");
        System.out.println("$ jstat -gc <pid> 500 4        (a sample every 500 ms, 4 samples)");
        tool(bin.resolve("jstat").toString(), "-gc", pid, "500", "4");
        System.out.println("$ jcmd <pid> GC.heap_info");
        tool(bin.resolve("jcmd").toString(), pid, "GC.heap_info");

        System.out.println("-- from inside: GarbageCollectorMXBean");
        for (GarbageCollectorMXBean gc : ManagementFactory.getGarbageCollectorMXBeans())
            System.out.printf("%-20s collections=%4d  time=%4d ms%n", gc.getName(), gc.getCollectionCount(), gc.getCollectionTime());
        System.out.println("-- from inside: MemoryPoolMXBean (heap pools), used now and peak");
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans())
            if (pool.getType() == MemoryType.HEAP)
                System.out.printf("%-18s used %7d KB   peak %7d KB%n", pool.getName(), pool.getUsage().getUsed() >> 10, pool.getPeakUsage().getUsed() >> 10);
    }

    static void serveForever() {                          // 20 short-lived results per request, forever
        Random rnd = new Random(42);
        while (true) {
            List<SearchResult> page = new ArrayList<>();
            for (int i = 0; i < 20; i++) page.add(new SearchResult(catalog.get(rnd.nextInt(300_000)), "snippet " + i, i * 0.1));
            sink = page;
        }
    }

    static void tool(String... cmd) throws Exception {   // run a JDK tool against this very JVM and copy its output
        Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        String out = new String(p.getInputStream().readAllBytes());
        p.waitFor();
        System.out.print(out.replace(String.valueOf(ProcessHandle.current().pid()), "<pid>"));
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseG1GC -Xms256m -Xmx256m
// @nondeterministic: the counters and sizes change from sample to sample and from run to run; the addresses in GC.heap_info differ every run
