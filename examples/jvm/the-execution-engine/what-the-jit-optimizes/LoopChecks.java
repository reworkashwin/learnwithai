// @nondeterministic: Stamps and compile ids in the compilation log change between runs. The method name, the trap reasons, the phase name, and the final number are the facts this lesson uses.
// @run-on: 21
// @javap
// @stdout-filter: LoopChecks|uncommon_trap|rangeCheckElimination|</task>|^2800000$
public class LoopChecks {
    static final String LOG = "/tmp/bj-jit-loop.log";

    static int sum(int[] a) {
        int s = 0;
        for (int i = 0; i < a.length; i++) s += a[i];
        return s;
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            String java = ProcessHandle.current().info().command().orElseThrow();
            String cp = System.getProperty("java.class.path");
            System.out.println("LoopChecks child -XX:+UnlockDiagnosticVMOptions -XX:-BackgroundCompilation -XX:+LogCompilation");
            int code = new ProcessBuilder(java,
                    "-XX:+UnlockDiagnosticVMOptions", "-XX:-BackgroundCompilation",
                    "-XX:+LogCompilation", "-XX:LogFile=" + LOG,
                    "-cp", cp, "LoopChecks", "run").inheritIO().start().waitFor();
            if (code != 0) System.exit(code);
            printMarkedTasks(LOG, "method='LoopChecks sum", "range_check");
            printMarkedTasks(LOG, "method='LoopChecks sum", "rangeCheckElimination");
            return;
        }
        int[] a = new int[8];
        for (int i = 0; i < a.length; i++) a[i] = i;
        int s = 0;
        for (int n = 0; n < 100_000; n++) s += sum(a);
        System.out.println(s);
    }

    static void printMarkedTasks(String path, String methodNeedle, String marker) throws Exception {
        var lines = java.nio.file.Files.readAllLines(java.nio.file.Path.of(path));
        boolean found = false;
        for (int i = 0; i < lines.size(); i++) {
            String header = lines.get(i);
            if (!header.startsWith("<task ") || !header.contains(methodNeedle)) continue;
            int end = i + 1;
            while (end < lines.size() && !lines.get(end).equals("</task>")) end++;
            boolean hit = false;
            for (int j = i; j < end; j++) if (lines.get(j).contains(marker)) hit = true;
            if (!hit) continue;
            found = true;
            System.out.println(header.trim());
            for (int j = i + 1; j < end; j++) {
                String l = lines.get(j);
                if (l.contains("uncommon_trap") || l.contains("rangeCheckElimination")) {
                    System.out.println(l.trim());
                }
            }
            System.out.println("</task>");
        }
        if (!found) {
            System.out.println("NO MARKED TASK " + marker);
            System.exit(2);
        }
    }
}
