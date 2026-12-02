import com.sun.management.HotSpotDiagnosticMXBean;
import com.sun.management.VMOption;
import java.lang.management.ManagementFactory;
import java.util.ArrayList;
import java.util.List;

/** What does HotSpot choose by itself (collector, max and initial heap) and which flags change its mind? */
public class Ergonomics {
    public static void main(String[] args) throws Exception {
        if (args.length > 0) {                            // the child: report the final values and where they came from
            HotSpotDiagnosticMXBean hs = ManagementFactory.getPlatformMXBean(HotSpotDiagnosticMXBean.class);
            String gc = "?";
            for (String f : new String[] {"UseSerialGC", "UseParallelGC", "UseG1GC", "UseZGC", "UseShenandoahGC"}) {
                VMOption o = hs.getVMOption(f);
                if (o.getValue().equals("true")) gc = f.substring(3) + " (" + o.getOrigin() + ")";
            }
            VMOption max = hs.getVMOption("MaxHeapSize"), init = hs.getVMOption("InitialHeapSize");
            System.out.printf("   cpus %2d | %-21s | max heap %5d MB (%s) | initial heap %4d MB%n",
                    Runtime.getRuntime().availableProcessors(), gc,
                    Long.parseLong(max.getValue()) >> 20, max.getOrigin(), Long.parseLong(init.getValue()) >> 20);
            return;
        }
        String java = ProcessHandle.current().info().command().orElseThrow();
        String[] variants = {"", "-XX:MaxRAM=1g", "-XX:MaxRAM=1g -XX:MaxRAMPercentage=75", "-XX:MaxRAM=200m",
                "-XX:ActiveProcessorCount=1", "-Xmx2g", "-Xms512m -Xmx512m"};
        for (String v : variants) {
            System.out.println("java " + (v.isEmpty() ? "(no flags)" : v));
            List<String> cmd = new ArrayList<>(List.of(java));
            if (!v.isEmpty()) cmd.addAll(List.of(v.split(" ")));
            cmd.addAll(List.of("-cp", System.getProperty("java.class.path"), "Ergonomics", "child"));
            new ProcessBuilder(cmd).inheritIO().start().waitFor();
        }
    }
}
// @run-on: 21
// @nondeterministic: the defaults depend on this machine (12 CPUs, 24 GB of RAM, macOS); on another machine or in a container the first line differs
