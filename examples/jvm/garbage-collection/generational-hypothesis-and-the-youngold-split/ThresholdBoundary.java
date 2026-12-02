import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.util.ArrayList;
import java.util.List;

/** Exercise solution: 370 vs 390 long-lived Books in a 768 KB survivor space (Serial, -Xmn8m). Which one lowers the threshold? */
public class ThresholdBoundary {
    record Book(String title, byte[] text) {}             // 1,040 bytes each, with its array
    static Object sink;

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            String javaBin = ProcessHandle.current().info().command().orElseThrow();
            for (String keep : new String[] {"370", "390"}) {
                System.out.println("== " + keep + " Books = " + Integer.parseInt(keep) * 1040 + " bytes");
                Process p = new ProcessBuilder(javaBin, "-XX:+UseSerialGC", "-Xmx64m", "-Xmn8m", "-Xlog:gc+age=trace:stdout:tags",
                        "-cp", System.getProperty("java.class.path"), "ThresholdBoundary", keep).redirectErrorStream(true).start();
                for (String line : new String(p.getInputStream().readAllBytes()).split("\n"))
                    if (line.contains("GC(1)") || line.contains("GC(2)")) System.out.println("   " + line);
                p.waitFor();
            }
            return;
        }
        int keep = Integer.parseInt(args[0]);
        GarbageCollectorMXBean young = ManagementFactory.getGarbageCollectorMXBeans().get(0);
        System.gc();
        long start = young.getCollectionCount();
        List<Book> shelf = new ArrayList<>(keep);
        for (int i = 0; i < keep; i++) shelf.add(new Book("Keeper", new byte[1000]));
        while (young.getCollectionCount() - start < 2) sink = new Book("Temp", new byte[1000]);
        if (shelf.size() != keep) throw new AssertionError();
    }
}
// @run-on: 21
// @nondeterministic: the JVM's own few-KB objects in the age table can vary slightly; the threshold decision is stable
