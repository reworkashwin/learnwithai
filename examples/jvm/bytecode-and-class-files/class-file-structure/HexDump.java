// @run-on: 21
import java.io.InputStream;

/** Reads its own .class file and prints the first bytes, labeled. */
public class HexDump {

    static int u2(byte[] b, int i) { return ((b[i] & 0xff) << 8) | (b[i + 1] & 0xff); }

    public static void main(String[] args) throws Exception {
        byte[] b;
        try (InputStream in = HexDump.class.getResourceAsStream("HexDump.class")) {
            b = in.readAllBytes();
        }
        System.out.println("HexDump.class is " + b.length + " bytes. The first 10:");
        for (int i = 0; i < 10; i++) System.out.printf("%02x ", b[i]);
        System.out.println();
        System.out.printf("bytes 0-3  magic               = %02x%02x%02x%02x%n", b[0], b[1], b[2], b[3]);
        System.out.println("bytes 4-5  minor_version       = " + u2(b, 4));
        System.out.println("bytes 6-7  major_version       = " + u2(b, 6) + "  (Java " + (u2(b, 6) - 44) + ")");
        System.out.println("bytes 8-9  constant_pool_count = " + u2(b, 8) + "  (so entries #1 to #" + (u2(b, 8) - 1) + ")");
    }
}
