import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;

public class CodeHeapSizes {
    public static void main(String[] args) {
        long sum = 0;
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans()) {
            if (pool.getName().startsWith("Code")) {
                long max = pool.getUsage().getMax() / 1024;
                sum += max;
                System.out.printf("%-32s max %6d KB%n", pool.getName(), max);
            }
        }
        System.out.println("together: " + sum + " KB = " + sum / 1024 + " MB");
    }
}
// @run-on: 21
// @nondeterministic: the non-nmethods size depends on the number of compiler threads, which depends on the CPU count
