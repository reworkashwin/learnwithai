import jdk.jfr.Recording;
import jdk.jfr.consumer.RecordedEvent;
import jdk.jfr.consumer.RecordingFile;
import java.nio.file.Files;
import java.nio.file.Path;

/** Ask JFR which allocations left HotSpot's fast path: a new TLAB, or no TLAB at all. Run with and without TLABs. */
public class TlabEvents {
    record Book(String title, int pages) {}
    static Object sink;                                   // a static field: every object escapes, nothing is optimized away

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {                           // launch two fresh JVMs: TLABs on (the default), then off
            String java = ProcessHandle.current().info().command().orElseThrow();
            for (String flag : new String[] {"-XX:+UseTLAB", "-XX:-UseTLAB"}) {
                System.out.println("== java -Xmx64m " + flag);
                new ProcessBuilder(java, "-Xmx64m", flag, "-cp", System.getProperty("java.class.path"), "TlabEvents", flag)
                        .inheritIO().start().waitFor();
            }
            return;
        }
        Path file = Files.createTempFile("tlab", ".jfr");
        try (Recording rec = new Recording()) {
            rec.enable("jdk.ObjectAllocationInNewTLAB");     // the first object in a freshly refilled TLAB
            rec.enable("jdk.ObjectAllocationOutsideTLAB");   // an object allocated directly in the shared heap
            rec.start();
            for (int i = 0; i < 100_000; i++) sink = new Book("Dune", i);
            sink = new byte[100 * 1024];                  // 100 KB
            sink = new byte[600 * 1024];                  // 600 KB: more than half of a 1 MB region
            rec.stop();
            rec.dump(file);
        }
        boolean details = args[0].equals("-XX:+UseTLAB");
        int newTlab = 0, outside = 0;
        for (RecordedEvent e : RecordingFile.readAllEvents(file)) {
            String cls = e.getClass("objectClass").getName();
            long size = e.getLong("allocationSize");
            String type = cls.equals("TlabEvents$Book") ? "Book" : cls.equals("[B") && size >= 100 * 1024 ? "byte[]" : null;
            if (type == null || !"main".equals(e.getThread().getJavaName())) continue;   // only our own objects
            if (e.getEventType().getName().endsWith("InNewTLAB")) {
                newTlab++;
                if (details) System.out.printf("new TLAB of %3d KB, first object in it: %s (%d bytes)%n", e.getLong("tlabSize") / 1024, type, size);
            } else {
                outside++;
                if (details) System.out.printf("outside any TLAB:                 %s (%d KB)%n", type, size / 1024);
            }
        }
        System.out.printf("100000 Books + 2 arrays: %d new-TLAB events, %d outside-TLAB events%n", newTlab, outside);
    }
}
// @run-on: 21
// @nondeterministic: how eden's regions are carved into TLABs can differ between runs, which changes the TLAB sizes and the number of refills
