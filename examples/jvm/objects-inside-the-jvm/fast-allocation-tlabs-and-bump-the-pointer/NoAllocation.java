import java.lang.management.ManagementFactory;

/** Escape analysis: a Book that never leaves its method need not be allocated on the heap at all. */
public class NoAllocation {
    record Book(String title, int pages) {}

    static int pagesOf(int i) {
        Book b = new Book("Dune", i);                     // b never escapes pagesOf: not stored, not returned, not passed on
        return b.pages();
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {                           // run twice in fresh JVMs: escape analysis on (default), then off
            String java = ProcessHandle.current().info().command().orElseThrow();
            for (String flag : new String[] {"-XX:+DoEscapeAnalysis", "-XX:-DoEscapeAnalysis"})
                new ProcessBuilder(java, flag, "-cp", System.getProperty("java.class.path"), "NoAllocation", flag)
                        .inheritIO().start().waitFor();
            return;
        }
        var threads = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
        long sum = 0;
        for (int i = 0; i < 200_000; i++) sum += pagesOf(i);            // warm-up: let the JIT (C2) compile pagesOf
        long before = threads.getCurrentThreadAllocatedBytes();
        for (int i = 0; i < 1_000_000; i++) sum += pagesOf(i);          // one million `new Book(...)` in the source code
        long after = threads.getCurrentThreadAllocatedBytes();
        System.out.printf("%s: 1,000,000 x new Book(...) -> %,d bytes allocated on the heap (sum %d)%n", args[0], after - before, sum);
    }
}
// @run-on: 21
// @nondeterministic: the result depends on the JIT having compiled pagesOf with C2 before the measured loop starts
