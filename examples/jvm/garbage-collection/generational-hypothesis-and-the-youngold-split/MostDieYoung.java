import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.util.ArrayList;
import java.util.List;

/** Serve 200,000 search requests. Each creates short-lived objects; one request in 1,000 adds a Book to a long-lived list. */
public class MostDieYoung {
    record Book(String title, int pages) {}
    record SearchResult(Book book, double score) {}
    static Object sink;                                   // the latest result list: garbage once the next one replaces it

    public static void main(String[] args) {
        var me = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
        List<Book> bestsellers = new ArrayList<>();       // long-lived: lives until main returns
        long before = me.getCurrentThreadAllocatedBytes();
        for (int request = 0; request < 200_000; request++) {
            List<SearchResult> results = new ArrayList<>();
            for (int i = 0; i < 20; i++) results.add(new SearchResult(new Book("Dune", i), i * 0.5));
            sink = results;
            if (request % 1_000 == 0) bestsellers.add(new Book("Bestseller", request));
        }
        long allocated = me.getCurrentThreadAllocatedBytes() - before;
        System.out.printf("allocated by main: %,d MB%n", allocated / (1024 * 1024));
        for (var gc : ManagementFactory.getGarbageCollectorMXBeans())
            System.out.printf("%-17s collections: %3d, total time: %d ms%n", gc.getName(), gc.getCollectionCount(), gc.getCollectionTime());
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans())
            if (pool.getName().matches("Survivor Space|Tenured Gen"))
                System.out.printf("%-17s used now: %,d KB%n", pool.getName(), pool.getUsage().getUsed() / 1024);
        System.out.println("long-lived Books kept: " + bestsellers.size());
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseSerialGC -Xmx64m -Xmn8m
// @nondeterministic: the number of collections and their times depend on JIT timing and the machine
