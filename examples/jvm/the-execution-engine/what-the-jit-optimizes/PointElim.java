// @nondeterministic: Compile ids, type ids and stamps in the compilation log change between runs. The method name, the klass name, inline (hot), and eliminate_allocation are the facts this lesson uses.
// @run-on: 21
// @javap
// @stdout-filter: PointElim|eliminate_allocation|inline_success|<method |<klass |<jvms |</task>|^8700000$
public class PointElim {
    static final String LOG = "/tmp/bj-jit-point-elim.log";

    static final class Point {
        final int x, y;
        Point(int x, int y) { this.x = x; this.y = y; }
        int sum() { return x + y; }
    }

    static int localSum(int i) {
        Point p = new Point(i & 7, 40);
        return p.sum();
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            // The compilation log is flushed when the JVM exits, so a child runs the loop and this process reads the file afterwards.
            String java = ProcessHandle.current().info().command().orElseThrow();
            String cp = System.getProperty("java.class.path");
            System.out.println("PointElim child -XX:+UnlockDiagnosticVMOptions -XX:-BackgroundCompilation -XX:+LogCompilation");
            int code = new ProcessBuilder(java,
                    "-XX:+UnlockDiagnosticVMOptions", "-XX:-BackgroundCompilation",
                    "-XX:+LogCompilation", "-XX:LogFile=" + LOG,
                    "-cp", cp, "PointElim", "run").inheritIO().start().waitFor();
            if (code != 0) System.exit(code);
            printMarkedTasks(LOG, "method='PointElim localSum", "eliminate_allocation");
            return;
        }
        int s = 0;
        for (int i = 0; i < 200_000; i++) s += localSum(i);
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
                if (l.contains(marker) || l.contains("</" + marker) || l.contains("<jvms ")
                        || l.contains("inline_success") || l.contains("<klass ") || l.contains("<method ")) {
                    System.out.println(l.trim());
                }
            }
            System.out.println("</task>");
        }
        if (!found) {
            System.out.println("NO MARKED TASK");
            System.exit(2);
        }
    }
}
