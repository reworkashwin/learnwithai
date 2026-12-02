import java.lang.management.BufferPoolMXBean;
import java.lang.management.ManagementFactory;
import java.lang.ref.Reference;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;

public class DirectReuse {
    public static void main(String[] args) throws Exception {
        Path storage = Files.createTempFile("cover", ".bin");
        ByteBuffer buf = ByteBuffer.allocateDirect(1024 * 1024);      // allocated once, before the loop
        try (FileChannel channel = FileChannel.open(storage, StandardOpenOption.WRITE)) {
            for (int upload = 0; upload < 200; upload++) {
                buf.clear();                                          // position 0, limit = capacity: ready to fill
                while (buf.hasRemaining()) buf.put((byte) upload);    // "receive" 1 MB of upload data
                buf.flip();                                           // limit = what was written, position 0: ready to drain
                channel.position(0);
                while (buf.hasRemaining()) channel.write(buf);        // native I/O straight from the direct buffer
            }
        }
        System.out.println("processed 200 uploads of 1 MB");
        for (BufferPoolMXBean pool : ManagementFactory.getPlatformMXBeans(BufferPoolMXBean.class))
            if (pool.getName().equals("direct"))
                System.out.println("direct pool: " + pool.getCount() + " buffer(s), "
                        + pool.getTotalCapacity() / 1024 + " KB capacity");
        Reference.reachabilityFence(buf);                             // buf is still in use up to here
        Files.delete(storage);
    }
}
// @run-on: 21
// @jvm-flags: -XX:MaxDirectMemorySize=16m -XX:+DisableExplicitGC
