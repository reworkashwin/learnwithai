import java.nio.ByteBuffer;

public class DirectNoExplicitGc {
    public static void main(String[] args) {
        int i = 0;
        try {
            for (; i < 200; i++) {
                ByteBuffer buf = ByteBuffer.allocateDirect(1024 * 1024);   // same loop as DirectFreed
                buf.put(0, (byte) 42);
            }
            System.out.println("allocated all 200 buffers");
        } catch (OutOfMemoryError e) {
            System.out.println("buffer #" + (i + 1) + " failed: " + e.getMessage());
        }
    }
}
// @run-on: 21
// @jvm-flags: -XX:MaxDirectMemorySize=16m -XX:+DisableExplicitGC
