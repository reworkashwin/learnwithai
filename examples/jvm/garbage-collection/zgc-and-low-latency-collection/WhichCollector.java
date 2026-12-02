import com.sun.management.HotSpotDiagnosticMXBean;
import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;

/** Exercise solution: report, from inside the running service, which HotSpot collector (and ZGC mode) it uses. */
public class WhichCollector {
    public static void main(String[] args) {
        HotSpotDiagnosticMXBean hotspot = ManagementFactory.getPlatformMXBean(HotSpotDiagnosticMXBean.class);
        String[] gcFlags = {"UseSerialGC", "UseParallelGC", "UseG1GC", "UseZGC", "UseShenandoahGC"};
        for (String flag : gcFlags) {
            var option = hotspot.getVMOption(flag);       // HotSpot-specific: the final value of a -XX flag
            if (option.getValue().equals("true")) {
                String mode = flag.equals("UseZGC")
                        ? (hotspot.getVMOption("ZGenerational").getValue().equals("true") ? " (generational)" : " (non-generational)")
                        : "";
                System.out.println("collector: " + flag.substring(3) + mode + ", set by " + option.getOrigin());
            }
        }
        for (GarbageCollectorMXBean gc : ManagementFactory.getGarbageCollectorMXBeans())
            System.out.println("bean: " + gc.getName() + ", collections so far: " + gc.getCollectionCount());
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseZGC -XX:+ZGenerational
