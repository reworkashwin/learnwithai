/** Allocate about 2.4 MB of small objects on the main thread, then ask for a GC, with HotSpot's TLAB log on. */
public class TlabLog {
    record Book(String title, int pages) {}
    static Object sink;                                   // a static field: every Book escapes, so none is optimized away

    public static void main(String[] args) {
        System.out.println(">> allocating 100000 Books (24 bytes each)");
        for (int i = 0; i < 100_000; i++) sink = new Book("Dune", i);
        System.out.println(">> System.gc()");
        System.gc();                                      // at a GC, every thread's TLAB is retired
    }
}
// @run-on: 21
// @jvm-flags: -Xmx64m -Xlog:gc+tlab=trace:stdout:level -Xlog:os+thread=info:stdout:level
// @stdout-filter: ^>>|TLAB: (fill|gc)|TLAB totals|JavaThread detaching|Thread attached
// @nondeterministic: thread ids, the number of JVM-internal threads that allocate, and how eden's regions are carved up vary between runs
