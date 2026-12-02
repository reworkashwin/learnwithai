import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;

public class CodeCache {

    static long work(int n) { long s = 0; for (int i = 0; i < n; i++) s += i % 7; return s; }

    public static void main(String[] args) {
        long total = 0;
        for (int i = 0; i < 20_000; i++) total += work(1_000);   // hot enough to be JIT-compiled
        System.out.println("result: " + total);
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans()) {
            if (pool.getName().startsWith("CodeHeap")) {
                System.out.printf("%-30s used %4d KB of max %6d KB%n", pool.getName(),
                        pool.getUsage().getUsed() / 1024, pool.getUsage().getMax() / 1024);
            }
        }
    }
}
// @run-on: 21
// @nondeterministic: how much code the JIT compiles, and when, varies from run to run
