import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.lang.ref.WeakReference;

/** The Nepotism experiment in three fresh JVMs: Serial, Parallel and G1. */
public class NepotismEverywhere {
    static final class Shelf { Object newest; }
    record Book(String title) {}
    static Shelf shelf;
    static Object sink;
    static GarbageCollectorMXBean young;

    static void youngGc() {
        long n = young.getCollectionCount();
        while (young.getCollectionCount() == n) sink = new byte[1000];
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            String javaBin = ProcessHandle.current().info().command().orElseThrow();
            for (String gc : new String[] {"-XX:+UseSerialGC", "-XX:+UseParallelGC", "-XX:+UseG1GC"})
                new ProcessBuilder(javaBin, gc, "-Xmx64m", "-cp", System.getProperty("java.class.path"), "NepotismEverywhere", gc)
                        .inheritIO().start().waitFor();
            return;
        }
        young = ManagementFactory.getGarbageCollectorMXBeans().stream()          // the young collector's MXBean
                .filter(b -> b.getName().matches("Copy|PS Scavenge|G1 Young Generation")).findFirst().orElseThrow();
        shelf = new Shelf();
        System.gc();                                      // the Shelf moves to the old generation
        Book linked = new Book("Dune"), loner = new Book("Emma");
        shelf.newest = linked;                            // old -> young
        WeakReference<Book> d = new WeakReference<>(linked), e = new WeakReference<>(loner);
        linked = null; loner = null; shelf = null;        // everything is garbage now
        youngGc();
        boolean dune1 = d.get() != null, emma1 = e.get() != null;
        youngGc();
        boolean dune2 = d.get() != null;
        System.gc();
        System.out.printf("%-20s young GC 1: Dune %-5s Emma %-5s | young GC 2: Dune %-5s | full GC: Dune %s%n",
                args[0], dune1, emma1, dune2, d.get() != null);
    }
}
// @run-on: 21
