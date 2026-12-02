import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.lang.management.MemoryType;
import java.util.List;
import java.util.stream.Collectors;

/** Which collectors does this JDK 21 build contain? Start a JVM with each flag and ask it what it is running. */
public class CollectorCatalog {
    public static void main(String[] args) throws Exception {
        if (args.length > 0) {                            // the child JVM: describe yourself
            String gcs = ManagementFactory.getGarbageCollectorMXBeans().stream()
                    .map(GarbageCollectorMXBean::getName).collect(Collectors.joining(", "));
            String pools = ManagementFactory.getMemoryPoolMXBeans().stream()
                    .filter(p -> p.getType() == MemoryType.HEAP)
                    .map(MemoryPoolMXBean::getName).collect(Collectors.joining(", "));
            System.out.println("   collector beans: " + gcs);
            System.out.println("   heap pools:      " + pools);
            return;
        }
        String java = ProcessHandle.current().info().command().orElseThrow();
        String[] flags = {"(no flag)", "-XX:+UseSerialGC", "-XX:+UseParallelGC", "-XX:+UseG1GC",
                "-XX:+UseZGC", "-XX:+UseZGC -XX:+ZGenerational", "-XX:+UseShenandoahGC", "-XX:+UseConcMarkSweepGC"};
        for (String flag : flags) {
            System.out.println("java " + flag);
            List<String> cmd = new java.util.ArrayList<>(List.of(java));
            if (!flag.startsWith("(")) cmd.addAll(List.of(flag.split(" ")));
            cmd.addAll(List.of("-cp", System.getProperty("java.class.path"), "CollectorCatalog", "child"));
            Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
            String out = new String(p.getInputStream().readAllBytes());
            int exit = p.waitFor();
            System.out.print(exit == 0 ? out : "   exit " + exit + ": " + out.lines().findFirst().orElse("") + "\n");
        }
    }
}
// @run-on: 21
