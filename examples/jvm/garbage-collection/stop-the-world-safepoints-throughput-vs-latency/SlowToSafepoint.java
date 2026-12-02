import java.util.ArrayList;
import java.util.List;

/** A thread in a long counted loop delays a GC that another thread asks for: time to safepoint, measured three ways. */
public class SlowToSafepoint {
    static long total;

    static long sum(int[] a) {                            // a counted int loop with no calls inside
        long s = 0;
        for (int i = 0; i < a.length; i++) s += a[i] * 31 + (i ^ s);
        return s;
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {                           // the launcher: one fresh JVM per configuration
            String javaBin = ProcessHandle.current().info().command().orElseThrow();
            String[][] configs = {
                {"Parallel GC", "-XX:+UseParallelGC"},
                {"Parallel GC + loop safepoint polls", "-XX:+UseParallelGC -XX:+UseCountedLoopSafepoints -XX:LoopStripMiningIter=1000"},
                {"G1 (polls are on by default)", "-XX:+UseG1GC"}};
            for (String[] c : configs) {
                System.out.println("== " + c[0] + ": " + c[1]);
                List<String> cmd = new ArrayList<>(List.of(javaBin, "-Xmx1g", "-Xlog:safepoint:stdout:tags"));
                cmd.addAll(List.of(c[1].split(" ")));
                cmd.addAll(List.of("-cp", System.getProperty("java.class.path"), "SlowToSafepoint", "child"));
                Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
                for (String line : new String(p.getInputStream().readAllBytes()).split("\n")) {
                    var m = java.util.regex.Pattern.compile("Safepoint \"(\\w+SystemGC|G1CollectFull)\".*Reaching safepoint: (\\d+) ns.*Total: (\\d+) ns").matcher(line);
                    if (m.find()) System.out.printf("   %-20s reaching safepoint: %8.3f ms   whole pause: %8.3f ms%n",
                            m.group(1), Long.parseLong(m.group(2)) / 1e6, Long.parseLong(m.group(3)) / 1e6);
                }
                p.waitFor();
            }
            return;
        }
        int[] data = new int[100_000_000];                // 400 MB: one pass of sum() takes tens of milliseconds
        for (int i = 0; i < 20_000; i++) total += sum(new int[1000]);   // warm up: let C2 compile sum()
        Thread worker = new Thread(() -> { for (int r = 0; r < 40; r++) total += sum(data); }, "worker");
        worker.start();
        Thread.sleep(300);
        for (int k = 0; k < 3; k++) {                     // main asks for a GC three times while worker is looping
            System.gc();
            Thread.sleep(200);
        }
        worker.join();
    }
}
// @run-on: 21
// @nondeterministic: how long reaching the safepoint takes depends on where in its loop the worker happens to be
