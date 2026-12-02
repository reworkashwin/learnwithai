import java.nio.ByteBuffer;

public class BufferStates {

    static void show(String step, ByteBuffer b) {
        System.out.printf("%-26s position %d, limit %d, capacity %d%n", step, b.position(), b.limit(), b.capacity());
    }

    public static void main(String[] args) {
        ByteBuffer buf = ByteBuffer.allocateDirect(8);
        show("after allocateDirect(8):", buf);
        buf.put((byte) 'D').put((byte) 'u').put((byte) 'n');
        show("after put of 3 bytes:", buf);
        buf.flip();
        show("after flip():", buf);
        buf.get();
        show("after get of 1 byte:", buf);
        buf.clear();
        show("after clear():", buf);
    }
}
// @run-on: 21
