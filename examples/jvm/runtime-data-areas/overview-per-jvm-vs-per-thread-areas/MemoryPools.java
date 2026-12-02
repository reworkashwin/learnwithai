import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;

public class MemoryPools {
    public static void main(String[] args) {
        // The JVM reports the memory areas it manages as "memory pools".
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans()) {
            System.out.printf("%-16s %s%n", pool.getType(), pool.getName());
        }
    }
}
// @run-on: 21
