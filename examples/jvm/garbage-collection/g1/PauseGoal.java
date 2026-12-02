import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/** The same workload with three pause-time goals; G1's own log says how big eden was and how long each young pause took. */
public class PauseGoal {
    record Book(String title, byte[] text) {}
    static Object sink;

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            String javaBin = ProcessHandle.current().info().command().orElseThrow();
            Pattern pause = Pattern.compile("Pause Young \\(Normal\\).* ([0-9.]+)ms$"), eden = Pattern.compile("Eden regions: (\\d+)->");
            System.out.println("MaxGCPauseMillis   young pauses   average eden   average pause   longest pause");
            for (String goal : new String[] {"200", "20", "5"}) {
                Path log = Files.createTempFile("g1", ".log");
                new ProcessBuilder(javaBin, "-XX:+UseG1GC", "-Xmx1g", "-Xms1g", "-XX:MaxGCPauseMillis=" + goal,
                        "-Xlog:gc,gc+heap:file=" + log, "-cp", System.getProperty("java.class.path"), "PauseGoal", "child")
                        .inheritIO().start().waitFor();
                List<Double> ms = new ArrayList<>();
                List<Integer> edens = new ArrayList<>();
                for (String line : Files.readAllLines(log)) {
                    var p = pause.matcher(line);
                    if (p.find()) ms.add(Double.parseDouble(p.group(1)));
                    var e = eden.matcher(line);
                    if (e.find()) edens.add(Integer.parseInt(e.group(1)));
                }
                System.out.printf("%-18s %12d %11.0f MB %12.2f ms %12.2f ms%n", goal, ms.size(),
                        edens.stream().mapToInt(Integer::intValue).average().orElse(0),   // 1 MB regions in a 1 GB heap
                        ms.stream().mapToDouble(Double::doubleValue).average().orElse(0),
                        ms.stream().mapToDouble(Double::doubleValue).max().orElse(0));
                Files.delete(log);
            }
            return;
        }
        ArrayDeque<Book> recent = new ArrayDeque<>();     // the workload: a 100,000-Book window plus short-lived garbage
        for (int i = 0; i < 2_000_000; i++) {
            recent.addLast(new Book("Book", new byte[1000]));
            if (recent.size() > 100_000) recent.removeFirst();
            for (int j = 0; j < 2; j++) sink = new byte[1000];
        }
    }
}
// @run-on: 21
// @nondeterministic: pause times and eden sizes depend on the machine and on G1's own measurements during the run
