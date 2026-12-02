import com.sun.management.HotSpotDiagnosticMXBean;
import java.lang.management.ManagementFactory;
import java.util.ArrayList;
import java.util.List;

/** How each ZGC mode sets up memory at startup (-Xlog:gc+init), and whether references stay compressed. */
public class ZgcInit {
    public static void main(String[] args) throws Exception {
        if (args.length > 0) {                            // the child: report one flag and exit
            HotSpotDiagnosticMXBean hs = ManagementFactory.getPlatformMXBean(HotSpotDiagnosticMXBean.class);
            System.out.println(">> UseCompressedOops = " + hs.getVMOption("UseCompressedOops").getValue());
            return;
        }
        String java = ProcessHandle.current().info().command().orElseThrow();
        for (String mode : new String[] {"-XX:+UseG1GC", "-XX:+UseZGC -XX:-ZGenerational", "-XX:+UseZGC -XX:+ZGenerational"}) {
            System.out.println("== java -Xmx1g " + mode + " -Xlog:gc+init");
            List<String> cmd = new ArrayList<>(List.of(java, "-Xmx1g"));
            cmd.addAll(List.of(mode.split(" ")));
            cmd.addAll(List.of("-Xlog:gc+init", "-cp", System.getProperty("java.class.path"), "ZgcInit", "child"));
            Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
            new String(p.getInputStream().readAllBytes()).lines()
                    .filter(l -> l.matches(".*(mode|Address Space|Medium Page|Heap Region Size|GC Workers|Compressed Oops|>>).*"))
                    .forEach(l -> System.out.println("   " + l.replaceAll("^\\[[^]]*\\]\\[[^]]*\\]\\[[^]]*\\] ", "")));
            p.waitFor();
        }
    }
}
// @run-on: 21
