import com.sun.management.HotSpotDiagnosticMXBean;
import java.lang.management.ManagementFactory;

/** One size limit for the whole JVM's heap, and a separate size limit for each thread's stack. */
public class OneHeapManyStacks {
    public static void main(String[] args) {
        long heapMb = Runtime.getRuntime().maxMemory() / (1024 * 1024);
        System.out.println("max heap for the whole JVM (-Xmx):   " + heapMb + " MB");

        HotSpotDiagnosticMXBean hotspot = ManagementFactory.getPlatformMXBean(HotSpotDiagnosticMXBean.class);
        String stackKb = hotspot.getVMOption("ThreadStackSize").getValue();
        System.out.println("stack size for EACH new thread (-Xss): " + stackKb + " KB");
    }
}
// @run-on: 21
// @jvm-flags: -Xmx256m -Xss512k
