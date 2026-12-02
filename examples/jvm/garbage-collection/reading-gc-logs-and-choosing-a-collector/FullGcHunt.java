import java.util.*;

/** Exercise solution: Rahul's import job at -Xmx40m and at -Xmx128m. Classify every -Xlog:gc line and compare. */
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
                String kind = line.contains("Pause Full") ? "Full" : line.contains("Pause Young (Mixed)") ? "Young (Mixed)"
                        : line.contains("Pause Young") ? "Young (other)" : "Remark/Cleanup";
                if (line.contains("Evacuation Failure")) kind += " + Evacuation Failure";
                kinds.merge(kind, 1, Integer::sum);
                if (firstFull == null && kind.equals("Full")) firstFull = line;
                if (firstFailure == null && line.contains("Evacuation Failure")) firstFailure = line;
            }
            System.out.println("== java -XX:+UseG1GC " + heap + " -Xlog:gc");
            kinds.forEach((k, n) -> System.out.printf("   %-38s %3d%n", k, n));
            if (firstFailure != null) System.out.println("   first failure: " + firstFailure);
            if (firstFull != null) System.out.println("   first full GC: " + firstFull);
        }
    }
}
// @run-on: 21
// @nondeterministic: the number of each kind of pause, and when the first evacuation failure and full GC happen, vary between runs; at -Xmx40m full GCs appeared in every run we made, at -Xmx128m none
