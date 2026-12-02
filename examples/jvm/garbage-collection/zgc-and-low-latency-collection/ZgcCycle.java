import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.*;

/** One young (minor) collection of Generational ZGC, phase by phase, from the real -Xlog:gc+phases output. */
public class ZgcCycle {
    record Book(String isbn, String title, int pages) {}
    record SearchResult(Book book, String snippet, double score) {}
    static Object sink;

    public static void main(String[] args) throws Exception {
        if (args.length > 0) {                            // the child: the Bookshelf workload for one second
            Map<Integer, Book> catalog = new HashMap<>();
            Random rnd = new Random(42);
            long end = System.nanoTime() + 1_000_000_000L;
            while (System.nanoTime() < end) {
                int id = rnd.nextInt(600_000);
                catalog.put(id, new Book("isbn-" + id, "Title " + id, id % 900));
                List<SearchResult> page = new ArrayList<>();
                for (int i = 0; i < 20; i++) page.add(new SearchResult(catalog.get(id), "snippet " + i, i * 0.1));
                sink = page;
            }
            return;
        }
        String java = ProcessHandle.current().info().command().orElseThrow();
        List<String> cmd = List.of(java, "-Xmx1g", "-XX:+UseZGC", "-XX:+ZGenerational", "-Xlog:gc,gc+phases",
                "-cp", System.getProperty("java.class.path"), "ZgcCycle", "child");
        System.out.println("java -Xmx1g -XX:+UseZGC -XX:+ZGenerational -Xlog:gc,gc+phases   (lines of the first minor collection)");
        Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        String id = null;                                 // e.g. "GC(2)": found on the first "Minor Collection" line
        try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
            for (String line; (line = r.readLine()) != null; ) {
                if (id == null && line.contains("Minor Collection (")) id = line.substring(line.indexOf("GC("), line.indexOf(')', line.indexOf("GC(")) + 1);
                if (id != null && line.contains(id + " ")) System.out.println(line);
            }
        }
        p.waitFor();
    }
}
// @run-on: 21
// @nondeterministic: timestamps, phase durations, heap sizes and the id of the first minor collection differ between runs
