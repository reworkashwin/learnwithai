import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;

public class OneCodeHeap {
    public static void main(String[] args) {
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans()) {
            if (pool.getName().startsWith("Code")) {
                System.out.println(pool.getName() + ": max " + pool.getUsage().getMax() / 1024 + " KB");
            }
        }
    }
}
// @run-on: 21
// @jvm-flags: -XX:ReservedCodeCacheSize=200m
