import jdk.jfr.Recording;
import jdk.jfr.consumer.RecordedEvent;
import jdk.jfr.consumer.RecordingFile;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Run the same Bookshelf workload under five collectors and let JFR measure every GC pause. */
public class PauseCompare {
    record Book(String isbn, String title, int pages) {}
    record SearchResult(Book book, String snippet, double score) {}
    static Object sink;                                   // a static field: every result escapes

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {                           // the launcher: one fresh JVM per collector
            String java = ProcessHandle.current().info().command().orElseThrow();
            String[][] collectors = {
                {"Serial", "-XX:+UseSerialGC"}, {"Parallel", "-XX:+UseParallelGC"}, {"G1", "-XX:+UseG1GC"},
                {"ZGC (generational)", "-XX:+UseZGC -XX:+ZGenerational"}, {"Shenandoah", "-XX:+UseShenandoahGC"}};
            System.out.println("collector            pauses   longest    total   requests served in 2 s");
            for (String[] c : collectors) {
                List<String> cmd = new ArrayList<>(List.of(java, "-Xmx512m"));
                cmd.addAll(List.of(c[1].split(" ")));
                cmd.addAll(List.of("-cp", System.getProperty("java.class.path"), "PauseCompare", c[0]));
                new ProcessBuilder(cmd).inheritIO().start().waitFor();
            }
            return;
        }
        Path file = Files.createTempFile("pauses", ".jfr");
        long requests;
        try (Recording rec = new Recording()) {
            rec.enable("jdk.GCPhasePause");               // one event per stop-the-world GC pause, any collector
            rec.start();
            requests = serveRequests(2_000);
            rec.stop();
            rec.dump(file);
        }
        int pauses = 0;
        double longest = 0, total = 0;
        for (RecordedEvent e : RecordingFile.readAllEvents(file)) {
            double ms = e.getDuration().toNanos() / 1e6;
            pauses++;
            total += ms;
            longest = Math.max(longest, ms);
        }
        System.out.printf("%-19s %7d %7.3f ms %6.1f ms   %,d%n", args[0], pauses, longest, total, requests);
    }

    /** A long-lived catalog of up to 600,000 books, plus 20 short-lived search results per request. */
    static long serveRequests(long millis) {
        Map<Integer, Book> catalog = new HashMap<>();
        Random rnd = new Random(42);
        long end = System.nanoTime() + millis * 1_000_000, served = 0;
        while (System.nanoTime() < end) {
            int id = rnd.nextInt(600_000);
            catalog.put(id, new Book("isbn-" + id, "Title " + id, id % 900));   // replaces an old Book: old garbage
            List<SearchResult> page = new ArrayList<>();
            for (int i = 0; i < 20; i++) page.add(new SearchResult(catalog.get(id), "snippet " + i, i * 0.1));
            sink = page;                                  // young garbage as soon as the next request starts
            served++;
        }
        return served;
    }
}
// @run-on: 21
// @nondeterministic: pause counts, pause times and request counts depend on the machine, its load and JIT timing; the stable part on this machine was tens of ms (Serial, Parallel, G1) versus well under 1 ms (ZGC), while Shenandoah was usually 0.1-0.2 ms with an occasional pause of a few ms
