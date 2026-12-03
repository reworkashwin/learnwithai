import java.util.*;

/** Exercise solution: Rahul's import job at -Xmx40m and at -Xmx128m. Count every kind of pause in -Xlog:gc and compare. */
public class FullGcHunt {
    record Book(String isbn, String title, int pages) {}
    static final List<Book> imported = new ArrayList<>();   // every imported Book stays reachable: a growing live set
    static Object sink;

    public static void main(String[] args) throws Exception {
        if (args.length > 0) {                            // the child: the import job
            for (int i = 0; i < 250_000; i++) {
                imported.add(new Book("isbn-" + i, "Title " + i, i % 900));
                sink = new byte[2_000];                   // a per-row parse buffer: garbage at once
            }
            return;
        }
        String java = ProcessHandle.current().info().command().orElseThrow();
        for (String heap : new String[] {"-Xmx40m", "-Xmx128m"}) {
            Process p = new ProcessBuilder(java, "-XX:+UseG1GC", heap, "-Xlog:gc",
                    "-cp", System.getProperty("java.class.path"), "FullGcHunt", "child").redirectErrorStream(true).start();
            List<String> log = new String(p.getInputStream().readAllBytes()).lines().toList();
            p.waitFor();
            Map<String, Integer> kinds = new TreeMap<>();
            String firstFull = null, firstFailure = null;
            for (String line : log) {
                if (!line.contains(" Pause ")) continue;  // skip "Using G1" and the concurrent-cycle lines
                // the pause title: everything between "GC(n) " and the sizes, e.g. "Pause Young (Mixed) (G1 Evacuation Pause)"
                String title = line.replaceAll(".*GC\\(\\d+\\) ", "").replaceAll(" \\d+M->.*", "");
                kinds.merge(title, 1, Integer::sum);
                if (firstFull == null && line.contains("Pause Full")) firstFull = line;
                if (firstFailure == null && line.contains("Evacuation Failure")) firstFailure = line;
            }
            System.out.println("== java -XX:+UseG1GC " + heap + " -Xlog:gc");
            kinds.forEach((k, n) -> System.out.printf("   %3d x %s%n", n, k));
            if (firstFailure != null) System.out.println("   first failure: " + firstFailure);
            if (firstFull != null) System.out.println("   first full GC: " + firstFull);
        }
    }
}
// @run-on: 21
// @nondeterministic: the number of each kind of pause, and when the first evacuation failure and full GC happen, vary between runs; at -Xmx40m full GCs appeared in every run we made, at -Xmx128m none
