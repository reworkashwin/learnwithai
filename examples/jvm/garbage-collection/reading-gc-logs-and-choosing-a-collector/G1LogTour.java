import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Bookshelf's catalog service under G1, logged twice: one line per GC (-Xlog:gc), then everything to a file (-Xlog:gc*). */
public class G1LogTour {
    record Book(String isbn, String title, int pages) {}
    record SearchResult(Book book, String snippet, double score) {}
    static Map<Integer, Book> catalog = new HashMap<>();  // static: the catalog stays reachable for the whole run
    static Object sink;

    public static void main(String[] args) throws Exception {
        if (args.length > 0) {                            // the child JVM: the workload
            for (int i = 0; i < 300_000; i++) catalog.put(i, new Book("isbn-" + i, "Title " + i, i % 900));
            Random rnd = new Random(42);
            for (int r = 0; r < 1_000_000; r++) {         // one million requests, 20 short-lived results each
                List<SearchResult> page = new ArrayList<>();
                for (int i = 0; i < 20; i++) page.add(new SearchResult(catalog.get(rnd.nextInt(300_000)), "snippet " + i, i * 0.1));
                sink = page;
            }
            System.gc();                                  // an explicit full collection at the end
            return;
        }
        String java = ProcessHandle.current().info().command().orElseThrow();
        String cp = System.getProperty("java.class.path");

        System.out.println("== 1. java -Xms256m -Xmx256m -XX:+UseG1GC -Xlog:gc   (stdout)");
        run(java, "-Xms256m", "-Xmx256m", "-XX:+UseG1GC", "-Xlog:gc", "-cp", cp, "G1LogTour", "child")
                .forEach(System.out::println);

        Path log = Files.createTempDirectory("bookshelf").resolve("gc.log");
        System.out.println("== 2. java -Xms256m -Xmx256m -XX:+UseG1GC -Xlog:gc*:file=gc.log   (only GC(5) and the full GC shown)");
        run(java, "-Xms256m", "-Xmx256m", "-XX:+UseG1GC", "-Xlog:gc*:file=" + log, "-cp", cp, "G1LogTour", "child");
        List<String> lines = Files.readAllLines(log);
        String fullId = lines.stream().filter(l -> l.contains("Pause Full")).findFirst()
                .map(l -> l.substring(l.indexOf("GC("), l.indexOf(')', l.indexOf("GC(")) + 1)).orElse("none");
        lines.stream().filter(l -> l.contains("GC(5) ")).forEach(System.out::println);
        System.out.println("   …");
        lines.stream().filter(l -> l.contains(fullId + " ")).forEach(System.out::println);
    }

    static List<String> run(String... cmd) throws Exception {
        Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        List<String> out = new ArrayList<>();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
            for (String line; (line = r.readLine()) != null; ) out.add(line);
        }
        p.waitFor();
        return out;
    }
}
// @run-on: 21
// @nondeterministic: timestamps, pause times, CPU times, worker counts and the exact number of young collections vary between runs
