import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.nio.ByteBuffer;

public class DirectFreed {

    static long fullGcs() {
        long n = 0;
        for (GarbageCollectorMXBean gc : ManagementFactory.getGarbageCollectorMXBeans())
            if (gc.getName().equals("G1 Old Generation")) n += gc.getCollectionCount();
        return n;
    }

    public static void main(String[] args) {
        long before = fullGcs();
        long total = 0;
        for (int i = 0; i < 200; i++) {
            ByteBuffer buf = ByteBuffer.allocateDirect(1024 * 1024);   // 1 MB of native memory
            buf.put(0, (byte) 42);
            total += buf.capacity();
        }   // each buffer becomes unreachable right away, but its 1 MB stays reserved until a GC notices
        System.out.println("allocated " + total / (1024 * 1024) + " MB of direct buffers in total, with a 16 MB limit");
        System.out.println("full GCs during the loop: more than 0? " + (fullGcs() - before > 0));
    }
}
// @run-on: 21
// @jvm-flags: -XX:MaxDirectMemorySize=16m
