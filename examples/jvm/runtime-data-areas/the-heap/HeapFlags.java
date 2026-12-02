import com.sun.management.HotSpotDiagnosticMXBean;
import java.lang.management.ManagementFactory;

/** Ask the running JVM how its heap is set up. */
public class HeapFlags {
    public static void main(String[] args) {
        HotSpotDiagnosticMXBean hotspot = ManagementFactory.getPlatformMXBean(HotSpotDiagnosticMXBean.class);
        long maxHeap = Runtime.getRuntime().maxMemory();
        long region = Long.parseLong(hotspot.getVMOption("G1HeapRegionSize").getValue());

        System.out.println("max heap:         " + maxHeap / (1024 * 1024) + " MB");
        System.out.println("collector is G1?  " + hotspot.getVMOption("UseG1GC").getValue());
        System.out.println("G1 region size:   " + region / 1024 + " KB (chosen by: "
                + hotspot.getVMOption("G1HeapRegionSize").getOrigin() + ")");
        System.out.println("number of regions: " + maxHeap / region);
    }
}
// @run-on: 21
// @jvm-flags: -Xmx64m
