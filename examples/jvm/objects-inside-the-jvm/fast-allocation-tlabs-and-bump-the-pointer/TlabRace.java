import java.util.ArrayList;
import java.util.List;

/**
 * The same 10 million small allocations, done by 1 thread and then split over 4 threads,
 * with TLABs (the default) and without (-XX:-UseTLAB). Each configuration runs in a fresh JVM.
 * A rough measurement, not a benchmark: no JMH, best of 3 rounds, timings vary between runs and machines.
 */
public class TlabRace {
    record Book(String title, int pages) {}
    static final int TOTAL = 10_000_000;
    static volatile Object sink;

    public static void main(String[] args) throws Exception {
        if (args.length == 2) { worker(Integer.parseInt(args[0]), args[1]); return; }
        String java = ProcessHandle.current().info().command().orElseThrow();
        for (String threads : new String[] {"1", "4"})
            for (String flag : new String[] {"-XX:+UseTLAB", "-XX:-UseTLAB"})
                new ProcessBuilder(java, "-Xmx256m", flag, "-cp", System.getProperty("java.class.path"), "TlabRace", threads, flag)
                        .inheritIO().start().waitFor();
    }

    static void worker(int threads, String flag) throws Exception {
        long best = Long.MAX_VALUE;
        for (int round = 0; round < 3; round++) {
            List<Thread> all = new ArrayList<>();
            long start = System.nanoTime();
            for (int t = 0; t < threads; t++) {
                Thread th = new Thread(() -> {
                    Object[] mine = new Object[1024];     // each thread stores into its own array: the Books escape, threads share nothing
                    for (int i = 0; i < TOTAL / threads; i++) mine[i & 1023] = new Book("Dune", i);
                    sink = mine[0];
                });
                all.add(th);
                th.start();
            }
            for (Thread th : all) th.join();
            best = Math.min(best, System.nanoTime() - start);
        }
        System.out.printf("%d thread(s), %s: %5d ms%n", threads, flag, best / 1_000_000);
    }
}
// @run-on: 21
// @nondeterministic: timings depend on the machine, its load and the JIT; only the rough size of the gap is meaningful
