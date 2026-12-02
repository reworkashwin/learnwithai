import com.sun.management.HotSpotDiagnosticMXBean;
import java.lang.management.ManagementFactory;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;

public class DirectDefault {
    public static void main(String[] args) {
        var hotspot = ManagementFactory.getPlatformMXBean(HotSpotDiagnosticMXBean.class);
        System.out.println("-XX:MaxDirectMemorySize = " + hotspot.getVMOption("MaxDirectMemorySize").getValue() + "   (0 = not set)");
        System.out.println("Runtime.maxMemory()     = " + Runtime.getRuntime().maxMemory() + "   (the -Xmx64m heap)");

        List<ByteBuffer> kept = new ArrayList<>();
        try {
            while (true) kept.add(ByteBuffer.allocateDirect(4 * 1024 * 1024));
        } catch (OutOfMemoryError e) {
            System.out.println("caught: " + e.getMessage());
        }
    }
}
// @run-on: 21
// @jvm-flags: -Xmx64m
