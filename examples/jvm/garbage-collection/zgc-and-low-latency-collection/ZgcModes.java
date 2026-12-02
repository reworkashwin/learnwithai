import jdk.jfr.Recording;
import jdk.jfr.consumer.RecordedEvent;
import jdk.jfr.consumer.RecordingFile;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** JDK 21 ships two ZGCs. Run the Bookshelf workload on each: the GC log, and how long "main" was stalled. */
public class ZgcModes {
    record Book(String isbn, String title, int pages) {}
    record SearchResult(Book book, String snippet, double score) {}
    static Object sink;

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {                           // the launcher: one fresh JVM per ZGC mode
            String java = ProcessHandle.current().info().command().orElseThrow();
            for (String mode : new String[] {"-XX:-ZGenerational", "-XX:+ZGenerational"}) {
                List<String> cmd = List.of(java, "-Xmx1g", "-XX:+UseZGC", mode, "-Xlog:gc,gc+init",
                        "-cp", System.getProperty("java.class.path"), "ZgcModes", "child");
                System.out.println("== java -Xmx1g -XX:+UseZGC " + mode + " -Xlog:gc,gc+init");
                Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
                int gcLines = 0, stallLines = 0;
                try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                    for (String line; (line = r.readLine()) != null; ) {
                        boolean collection = line.contains("Collection (") || line.contains("Garbage Collection");
                        if (line.contains("mode") || line.contains("Using The Z") || line.startsWith(">>")
                                || (collection && gcLines++ < 4)                       // the first 4 GC lines
                                || (line.contains("Allocation Stall (main)") && stallLines++ < 1)) System.out.println(line);
                    }
                }
                p.waitFor();
            }
            return;
        }
        Path file = Files.createTempFile("stalls", ".jfr");
        long requests;
        try (Recording rec = new Recording()) {
            rec.enable("jdk.ZAllocationStall");           // a Java thread waited because ZGC had not freed memory yet
            rec.enable("jdk.GCPhasePause");
            rec.start();
            requests = serveRequests(2_000);
            rec.stop();
            rec.dump(file);
        }
        int stalls = 0, pauses = 0;
        double stallMs = 0, longestStall = 0, longestPause = 0;
        for (RecordedEvent e : RecordingFile.readAllEvents(file)) {
            double ms = e.getDuration().toNanos() / 1e6;
            if (e.getEventType().getName().equals("jdk.GCPhasePause")) {
                pauses++;
                longestPause = Math.max(longestPause, ms);
            } else if ("main".equals(e.getThread().getJavaName())) {
                stalls++;
                stallMs += ms;
                longestStall = Math.max(longestStall, ms);
            }
        }
        System.out.printf(">> %,d requests in 2 s; %d GC pauses, longest %.3f ms; main had %d allocation stalls, %.0f ms in total, longest %.1f ms%n",
                requests, pauses, longestPause, stalls, stallMs, longestStall);
    }

    /** The same workload as PauseCompare: a long-lived catalog plus 20 short-lived results per request. */
    static long serveRequests(long millis) {
        Map<Integer, Book> catalog = new HashMap<>();
        Random rnd = new Random(42);
        long end = System.nanoTime() + millis * 1_000_000, served = 0;
        while (System.nanoTime() < end) {
            int id = rnd.nextInt(600_000);
            catalog.put(id, new Book("isbn-" + id, "Title " + id, id % 900));
            List<SearchResult> page = new ArrayList<>();
            for (int i = 0; i < 20; i++) page.add(new SearchResult(catalog.get(id), "snippet " + i, i * 0.1));
            sink = page;
            served++;
        }
        return served;
    }
}
// @run-on: 21
// @nondeterministic: GC timing, the number of collections and whether (and how long) the main thread stalls depend on the machine and its load
