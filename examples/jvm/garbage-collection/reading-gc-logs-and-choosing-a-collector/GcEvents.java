import jdk.jfr.Recording;
import jdk.jfr.consumer.RecordedEvent;
import jdk.jfr.consumer.RecordingFile;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** The same facts as the GC log, as structured JFR events: one jdk.GarbageCollection per GC, plus heap summaries. */
public class GcEvents {
    record Book(String isbn, String title, int pages) {}
    record SearchResult(Book book, String snippet, double score) {}
    static final Map<Integer, Book> catalog = new HashMap<>();
    static Object sink;

    public static void main(String[] args) throws Exception {
        Path file = Files.createTempFile("gc", ".jfr");
        try (Recording rec = new Recording()) {
            rec.enable("jdk.GarbageCollection");          // name, cause, sum of pauses, longest pause
            rec.enable("jdk.GCHeapSummary");              // heap used, "Before GC" and "After GC"
            rec.start();
            for (int i = 0; i < 300_000; i++) catalog.put(i, new Book("isbn-" + i, "Title " + i, i % 900));
            Random rnd = new Random(42);
            for (int r = 0; r < 500_000; r++) {
                List<SearchResult> page = new ArrayList<>();
                for (int i = 0; i < 20; i++) page.add(new SearchResult(catalog.get(rnd.nextInt(300_000)), "snippet " + i, i * 0.1));
                sink = page;
            }
            System.gc();
            rec.stop();
            rec.dump(file);
        }
        Map<Integer, long[]> heap = new HashMap<>();      // gcId -> {used before, used after}
        List<RecordedEvent> gcs = new ArrayList<>();
        for (RecordedEvent e : RecordingFile.readAllEvents(file)) {
            if (e.getEventType().getName().equals("jdk.GarbageCollection")) gcs.add(e);
            else heap.computeIfAbsent(e.getInt("gcId"), k -> new long[2])[e.getString("when").equals("Before GC") ? 0 : 1] = e.getLong("heapUsed");
        }
        gcs.sort(Comparator.comparingInt(e -> e.getInt("gcId")));
        for (RecordedEvent e : gcs) {
            int id = e.getInt("gcId");
            if (id > 3 && id < gcs.size() - 2) continue;  // first four and last two only
            long[] h = heap.getOrDefault(id, new long[2]);
            System.out.printf("gcId %2d  %-8s %-22s longest pause %6.3f ms   heap %3d MB -> %3d MB%n", id, e.getString("name"),
                    e.getString("cause"), e.getDuration("longestPause").toNanos() / 1e6, h[0] >> 20, h[1] >> 20);
        }
        System.out.println(gcs.size() + " jdk.GarbageCollection events in total");
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseG1GC -Xms256m -Xmx256m
// @nondeterministic: pause times and the number of young collections vary between runs
