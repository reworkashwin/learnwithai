import java.lang.management.BufferPoolMXBean;
import java.lang.management.ManagementFactory;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;

public class DirectMemory {
    public static void main(String[] args) {
        ByteBuffer heapBuf = ByteBuffer.allocate(1024);
        ByteBuffer directBuf = ByteBuffer.allocateDirect(1024);
        System.out.println("allocate():       isDirect = " + heapBuf.isDirect() + ", hasArray = " + heapBuf.hasArray());
        System.out.println("allocateDirect(): isDirect = " + directBuf.isDirect() + ", hasArray = " + directBuf.hasArray());

        List<ByteBuffer> buffers = new ArrayList<>();
        try {
            while (true) buffers.add(ByteBuffer.allocateDirect(1024 * 1024));
        } catch (OutOfMemoryError e) {
            System.out.println("caught: " + e);
        }
        for (BufferPoolMXBean pool : ManagementFactory.getPlatformMXBeans(BufferPoolMXBean.class)) {
            if (pool.getName().equals("direct")) {
                System.out.println("direct buffers alive: " + pool.getCount() + ", total capacity: " + pool.getTotalCapacity() / 1024 + " KB");
            }
        }
    }
}
// @run-on: 21
// @jvm-flags: -XX:MaxDirectMemorySize=16m
