/** Three things that stop every Java thread: two garbage collections and a thread dump. */
public class SafepointLog {
    record Book(String title, int pages) {}
    static Object sink;

    public static void main(String[] args) {
        System.out.println(">> allocating 3,000,000 Books");
        for (int i = 0; i < 3_000_000; i++) sink = new Book("Dune", i);   // eden fills up: young GCs
        System.out.println(">> Thread.getAllStackTraces()");
        Thread.getAllStackTraces();                                       // needs every thread stopped too
        System.out.println(">> System.gc()");
        System.gc();                                                      // a full GC
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseG1GC -Xmx64m -Xlog:gc:stdout:tags -Xlog:safepoint:stdout:tags
// @stdout-filter: ^>>|\[gc *\] GC|Safepoint "(G1|ThreadDump)
// @nondeterministic: the number of young GCs and every time in nanoseconds differ between runs
